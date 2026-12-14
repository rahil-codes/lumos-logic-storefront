import { payments } from './payments.js'
import { orders } from './orders.js'
import { shopping } from './shopping.js'
import { products } from './products.js'
import express from 'express'
import cors from 'cors'
import { accounts, check } from './auth.js'

export function createApp(services = {}) {
  check(
    process.env.JWT_SECRET?.length >= 32,
    'Set a strong JWT_SECRET (32+ characters)',
  )
  const app = express(),
    api = express.Router()
  app.disable('x-powered-by')
  if (process.env.NODE_ENV === 'production') {
    check(
      /^https:\/\/[^/]+$/.test(process.env.FRONTEND_ORIGIN),
      'Set HTTPS FRONTEND_ORIGIN',
    )
    app.set('trust proxy', 1)
  }
  app.use(
    cors({ origin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173' }),
  )
  app.use('/api', express.json({ limit: '64kb' }), api)
  api.use((req, res, next) => {
    req.body ??= {}
    next()
  })
  api.get('/health', (req, res) => res.json({ ok: true }))
  accounts(api)
  payments(api, services)
  orders(api)
  shopping(api)
  products(api, services)
  app.use((req, res) => res.status(404).json({ error: 'Route missing' }))
  app.use((err, req, res, next) => {
    if (err.name === 'VersionError')
      return res.status(409).json({ error: 'Data changed. Refresh and retry' })
    if (err.code === 11000)
      return res.status(409).json({ error: 'Record already exists' })
    if (err.name === 'CastError')
      return res.status(400).json({ error: 'Invalid identifier' })
    const code = err.status || 500
    res
      .status(code)
      .json({
        error: err.type
          ? 'Invalid request body'
          : code === 500
            ? 'Server error'
            : err.message,
      })
  })
  return app
}
