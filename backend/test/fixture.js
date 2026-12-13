import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
import mongoose from 'mongoose'
import crypto from 'node:crypto'
import { createApp } from '../app.js'
import { seed } from '../seed.js'

export async function fixture() {
  const db = await MongoMemoryReplSet.create({
    binary: { version: '7.0.24' },
    replSet: { count: 1 },
  })
  await mongoose.connect(db.getUri())
  const password = crypto.randomUUID()
  process.env.JWT_SECRET = crypto.randomUUID()
  process.env.RAZORPAY_KEY_ID = 'rzp_test_local'
  process.env.RAZORPAY_KEY_SECRET = crypto.randomUUID()
  process.env.FRONTEND_ORIGIN = 'http://localhost:5173'
  await seed(password)
  const payments = {}
  async function gateway(path, data) {
    if (path === 'orders') {
      const id = 'order_' + crypto.randomUUID()
      const pay = 'pay_' + id
      payments[pay] = {
        id: pay,
        order_id: id,
        amount: data.amount,
        currency: 'INR',
        status: 'captured',
      }
      return { id, ...data }
    }
    return payments[path.split('/')[1]] || {}
  }
  const app = createApp({
    gateway,
    uploadImage: async () => 'https://example.test/product.jpg',
  })
  function proof(id) {
    const payment = 'pay_' + id
    return {
      razorpay_order_id: id,
      razorpay_payment_id: payment,
      razorpay_signature: crypto
        .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
        .update(id + '|' + payment)
        .digest('hex'),
    }
  }
  return {
    app,
    proof,
    payments,
    password,
    async stop() {
      await mongoose.disconnect()
      await db.stop()
    },
  }
}
