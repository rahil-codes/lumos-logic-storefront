import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { fixture } from './fixture.js'
import { Order } from '../models.js'

let f, customer, other, seller, seller2, admin, a, b
const call = (method, path, user) =>
  request(f.app)
    [method]('/api' + path)
    .set('Authorization', 'Bearer ' + user?.token)
const get = (path, user) =>
  call('get', path, user)
    .expect(200)
    .then((r) => r.body)
before(async () => {
  f = await fixture()
  async function login(name) {
    return (
      await call('post', '/auth/login')
        .send({ email: name + '@lumos.test', password: f.password })
        .expect(200)
    ).body
  }
  customer = await login('customer')
  seller = await login('seller')
  seller2 = await login('seller2')
  admin = await login('admin')
  other = (
    await call('post', '/auth/register')
      .send({
        email: 'other@lumos.test',
        name: 'Other',
        password: f.password,
        role: 'Admin',
      })
      .expect(200)
  ).body
  a = (await get('/inventory', seller))[0]
  b = (await get('/inventory', seller2))[0]
})
after(async () => f?.stop())

test('registration cannot elevate privileges and current access overrides JWT', async () => {
  assert.equal(other.user.role, 'Customer')
  await call('get', '/users', other).expect(403)
  const change = (data) =>
    call('patch', '/users/' + other.user._id, admin)
      .send(data)
      .expect(200)
  await change({ role: 'Sales Person' })
  await get('/inventory', other)
  await change({ active: false })
  await call('get', '/inventory', other).expect(401)
  await change({ active: true, role: 'Customer' })
})
test('catalog filters, mocked image upload and seller ownership', async () => {
  const path = '/products?name=Echo&category=Audio&price=125'
  const product = (
    await call('post', path, seller)
      .type('image/png')
      .send(Buffer.from('mock'))
      .expect(201)
  ).body
  assert.equal(product.image, 'https://example.test/product.jpg')
  assert.equal(
    (await get('/products?q=ech&category=Audio&min=120&max=130')).length,
    1,
  )
  const edit = '/products/' + product._id + '?name=New&category=Audio&price=999'
  await call('put', edit, seller2).expect(404)
  await call('delete', '/products/' + product._id, seller2).expect(404)
  await call('put', edit, customer).expect(403)
  await call('put', edit, seller).expect(200)
  await call('delete', '/products/' + product._id, admin).expect(200)
})
test('personal wishlist and cart', async () => {
  for (const saved of [true, false]) {
    await call('put', '/wishlist/' + a._id, customer)
      .send({ saved })
      .expect(200)
    assert.equal(
      (await get('/shopping', customer)).products.length,
      Number(saved),
    )
    assert.equal((await get('/shopping', other)).products.length, 0)
  }
  await call('put', '/cart/' + a._id, customer)
    .send({ quantity: -1 })
    .expect(400)
})
test('database prices, verified capture, retries, seller projection and customer privacy', async () => {
  for (const p of [a, b])
    await call('put', '/cart/' + p._id, customer)
      .send({ quantity: 2 })
      .expect(200)
  const total = (a.price + b.price) * 2
  const pending = (
    await call('post', '/checkout', customer).send({ amount: 1 }).expect(200)
  ).body
  assert.equal(pending.amount, total * 100)
  const proof = f.proof(pending.order_id)
  const confirm = (data = proof, user = customer) =>
    call('post', '/confirm', user).send(data)
  await confirm({ ...proof, razorpay_signature: '0'.repeat(64) }).expect(400)
  await confirm(proof, other).expect(404)
  const payment = f.payments[proof.razorpay_payment_id]
  for (const [key, value] of Object.entries({
    amount: 1,
    status: 'authorized',
    currency: 'USD',
    order_id: 'unrelated',
  })) {
    const initial = payment[key]
    payment[key] = value
    await confirm().expect(409)
    payment[key] = initial
  }
  assert.equal(await Order.countDocuments(), 0)
  assert.equal((await get('/shopping', customer)).items.length, 2)
  const results = await Promise.all([confirm(), confirm()])
  for (const r of results) assert.equal(r.status, 200, JSON.stringify(r.body))
  const id = results[0].body._id
  assert.equal(results[1].body._id, id)
  await confirm().expect(200)
  assert.equal(await Order.countDocuments(), 1)
  assert.equal((await get('/shopping', customer)).items.length, 0)
  assert.equal((await get('/orders', customer))[0].total, total)
  assert.deepEqual(await get('/orders', other), [])
  await call('get', '/orders/' + id, other).expect(404)
  const record = await get('/orders/' + id, seller)
  assert.equal(record.items.length, 1)
  assert.equal(record.total, a.price * 2)
  assert.equal(record.paymentId, undefined)
  await call('patch', '/orders/' + id, seller)
    .send({ status: 'Shipped' })
    .expect(403)
  await call('patch', '/orders/' + id, admin)
    .send({ status: 'Shipped' })
    .expect(200)
  assert.equal((await get('/orders/' + id, customer)).status, 'Shipped')
  const stats = await get('/stats', admin)
  assert.equal(stats.count, 1)
  assert.equal(stats.sales, total)
})

test('reject live keys and preserve edits made after checkout starts', async () => {
  const key = process.env.RAZORPAY_KEY_ID
  process.env.RAZORPAY_KEY_ID = 'rzp_live_invalid'
  await call('post', '/checkout', customer).expect(503)
  process.env.RAZORPAY_KEY_ID = key
  const cart = (quantity) =>
    call('put', '/cart/' + a._id, customer)
      .send({ quantity })
      .expect(200)
  await cart(1)
  const { body } = await call('post', '/checkout', customer).expect(200)
  await cart(3)
  const order = await call('post', '/confirm', customer)
    .send(f.proof(body.order_id))
    .expect(200)
  assert.equal(order.body.total, a.price)
  assert.equal((await get('/shopping', customer)).items[0].quantity, 3)
  await cart(0)
  assert.equal((await get('/shopping', customer)).items.length, 0)
})
