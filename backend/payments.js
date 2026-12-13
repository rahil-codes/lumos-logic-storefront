import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { Cart, Checkout, Order } from './models.js'
import { check, customer, field } from './auth.js'

function keys() {
  const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret } = process.env
  check(
    id?.startsWith('rzp_test_') && secret,
    'Configure Razorpay test keys to check out',
    503,
  )
  return { id, secret }
}
async function razorpay(path, body) {
  const { id, secret } = keys()
  const response = await fetch('https://api.razorpay.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization:
        'Basic ' + Buffer.from(id + ':' + secret).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  })
  check(
    response.ok,
    'Razorpay request failed. Check test credentials or retry.',
    502,
  )
  return response.json()
}
function verify(id, payment, signature) {
  const digest = crypto
    .createHmac('sha256', keys().secret)
    .update(id + '|' + payment)
    .digest()
  check(
    /^[a-f0-9]{64}$/i.test(signature) &&
      crypto.timingSafeEqual(digest, Buffer.from(signature, 'hex')),
    'Invalid signature',
    400,
  )
}

export function payments(api, { gateway = razorpay }) {
  api.post('/checkout', customer, async (req, res) => {
    const { id: key } = keys()
    const user = req.user._id
    const cart = await Cart.findOne({ user }).populate('items.product')
    const items = (cart?.items || [])
      .filter((i) => i.product)
      .map(({ product: p, quantity }) => ({
        product: p._id,
        name: p.name,
        owner: p.owner,
        image: p.image,
        price: p.price,
        quantity,
      }))
    check(items.length, 'Empty cart')
    const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0)
    const amount = total * 100
    check(Number.isSafeInteger(amount), 'Amount too large')
    const order = await gateway('orders', {
      amount,
      currency: 'INR',
      receipt: crypto.randomUUID(),
    })
    check(
      order.id && order.amount === amount && order.currency === 'INR',
      'Invalid gateway response',
      502,
    )
    await Checkout.create({
      gatewayId: order.id,
      user,
      total,
      items,
      cartVersion: cart.__v,
    })
    res.json({ key, amount, currency: 'INR', order_id: order.id })
  })
  api.post('/confirm', customer, async (req, res) => {
    const gatewayId = field(req.body.razorpay_order_id)
    const paymentId = field(req.body.razorpay_payment_id)
    const filter = { gatewayId, user: req.user._id }
    verify(gatewayId, paymentId, field(req.body.razorpay_signature))
    const pending = await Checkout.findOne(filter)
    if (!pending) {
      const previous = await Order.findOne({ ...filter, paymentId })
      if (previous) return res.json(previous)
    }
    check(pending, 'Checkout missing', 404)
    const payment = await gateway('payments/' + encodeURIComponent(paymentId))
    check(
      payment.id === paymentId &&
        payment.order_id === pending.gatewayId &&
        payment.amount === pending.total * 100 &&
        payment.currency === 'INR' &&
        payment.status === 'captured',
      'Payment not confirmed. Retry after capture.',
      409,
    )
    try {
      const order = await mongoose.connection.transaction(async (session) => {
        const existing = await Order.findOne({ ...filter, paymentId }).session(
          session,
        )
        if (existing) return existing
        const record = new Order({
          ...filter,
          paymentId,
          total: pending.total,
          items: pending.items,
        })
        await record.save({ session })
        // Preserve edits made in another tab after checkout started.
        await Cart.updateOne(
          { user: filter.user, __v: pending.cartVersion },
          { $set: { items: [] }, $inc: { __v: 1 } },
          { session },
        )
        await Checkout.deleteOne({ _id: pending._id }, { session })
        return record
      })
      res.json(order)
    } catch (err) {
      if (err.code !== 11000) throw err
      const prior = await Order.findOne({ ...filter, paymentId })
      check(prior, 'Payment already used', 409)
      res.json(prior)
    }
  })
}
