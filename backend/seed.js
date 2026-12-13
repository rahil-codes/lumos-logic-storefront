import 'dotenv/config'
import mongoose from 'mongoose'
import bcrypt from 'bcryptjs'
import { User, Product } from './models.js'

const catalog = [
  ['Studio Wireless', 'Audio', 3499, '1583394838336-acd977736f90'],
  ['Orbit Watch', 'Wearables', 4299, '1523275335684-37898b6baf30'],
  ['Pocket Instant', 'Cameras', 6999, '1526170375885-4d8ecf77b99f'],
  ['Type 75 Mechanical', 'Workspace', 5499, '1618384887929-16ec33fab9ef'],
  ['Pulse Headphones', 'Audio', 2999, '1505740420928-5e560c06d30e'],
  ['Mini Boom', 'Audio', 2499, '1589003077984-894e133dabab'],
  ['Slate Tablet', 'Workspace', 18999, '1544244015-0df4b3ffc6b0'],
  ['Air Buds', 'Audio', 1999, '1606220945770-b5b6c2c55bf1'],
  ['Desk Bottle', 'Workspace', 899, '1602143407151-7111542de6e8'],
  ['Go Speaker', 'Audio', 3999, '1608043152269-423dbba4e7e1'],
  ['Book 13', 'Workspace', 44999, '1496181133206-80ce9b88a853'],
]
export async function seed(password) {
  if (!password || password.length < 12 || Buffer.byteLength(password) > 72)
    throw Error('Set DEMO_PASSWORD (12–72 bytes, at least 12 characters)')
  const users = []
  for (const [name, role] of [
    ['admin', 'Admin'],
    ['seller', 'Sales Person'],
    ['seller2', 'Sales Person'],
    ['customer', 'Customer'],
  ]) {
    const email = name + '@lumos.test'
    users.push(
      await User.findOneAndUpdate(
        { email },
        {
          $setOnInsert: {
            name,
            email,
            role,
            password: await bcrypt.hash(password, 12),
          },
        },
        { upsert: true, returnDocument: 'after' },
      ),
    )
  }
  for (const [i, [name, category, price, id]] of catalog
    .entries()
    .toArray()
    .reverse()) {
    const owner = users[1 + (i % 2)]._id
    await Product.updateOne(
      { name, owner },
      {
        $setOnInsert: {
          name,
          category,
          price,
          owner,
          image: '/images/' + id + '.jpg',
        },
      },
      { upsert: true },
    )
  }
}
if (import.meta.main) {
  if (process.env.NODE_ENV === 'production') throw Error('Demo only')
  await mongoose.connect(process.env.MONGODB_URI)
  try {
    await seed(process.env.DEMO_PASSWORD)
  } finally {
    await mongoose.disconnect()
  }
}
