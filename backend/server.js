import 'dotenv/config'
import mongoose from 'mongoose'
import { createApp } from './app.js'
import { Order } from './models.js'
await mongoose.connect(process.env.MONGODB_URI)
await Order.init()
createApp().listen(process.env.PORT || 5000, () =>
  console.log('Lumos API listening'),
)
