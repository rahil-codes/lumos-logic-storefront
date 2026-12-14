// Disposable, loopback-only development database. No simulated gateway in this server.
import 'dotenv/config'
import crypto from 'node:crypto'
import mongoose from 'mongoose'
import { MongoMemoryReplSet } from 'mongodb-memory-server-core'
import { seed } from './seed.js'
import { createApp } from './app.js'

if (process.env.NODE_ENV === 'production') throw Error('Local use only')
const db = await MongoMemoryReplSet.create({
  binary: { version: '7.0.24' },
  replSet: { count: 1 },
})
process.env.JWT_SECRET = crypto.randomUUID()
const password = crypto.randomUUID()
try {
  await mongoose.connect(db.getUri())
  await seed(password)
  const server = createApp().listen(5000, '127.0.0.1', () => {
    console.log('Local demo on port 5000. Temporary demo password:', password)
  })
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => server.close())
  await new Promise((resolve, reject) => {
    server.once('close', resolve)
    server.once('error', reject)
  })
} finally {
  await mongoose.disconnect()
  await db.stop()
}
