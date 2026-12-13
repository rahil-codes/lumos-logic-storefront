import mongoose from 'mongoose'
const { Schema, model } = mongoose
const ref = (name) => ({
  type: Schema.Types.ObjectId,
  ref: name,
  required: true,
})
const entity = (name, fields) =>
  model(
    name,
    new Schema(fields, { timestamps: true, optimisticConcurrency: true }),
  )
export const roles = ['Customer', 'Sales Person', 'Admin']
export const User = entity('User', {
  name: String,
  email: { type: String, unique: true },
  password: { type: String, select: false },
  role: { type: String, enum: roles, default: roles[0] },
  active: { type: Boolean, default: true },
})
export const Product = entity('Product', {
  owner: ref('User'),
  name: String,
  category: String,
  price: Number,
  image: String,
})
const personal = { ...ref('User'), unique: true }
export const Cart = entity('Cart', {
  user: personal,
  items: [{ product: ref('Product'), quantity: Number }],
})
export const Wishlist = entity('Wishlist', {
  user: personal,
  products: [ref('Product')],
})
const snapshot = {
  user: ref('User'),
  gatewayId: { type: String, unique: true },
  total: Number,
  items: [
    {
      product: ref('Product'),
      owner: ref('User'),
      name: String,
      price: Number,
      quantity: Number,
      image: String,
    },
  ],
}
export const Checkout = entity('Checkout', {
  ...snapshot,
  cartVersion: Number,
  createdAt: { type: Date, default: Date.now, expires: '7d' },
})
export const statuses = ['Paid', 'Processing', 'Shipped', 'Delivered']
export const Order = entity('Order', {
  ...snapshot,
  paymentId: { type: String, unique: true },
  status: { type: String, enum: statuses, default: 'Paid' },
})
