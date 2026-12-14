import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { rateLimit } from 'express-rate-limit'
import { User, roles } from './models.js'

export function check(condition, message = 'Invalid request', status = 400) {
  if (!condition) throw Object.assign(Error(message), { status })
}
export function field(value, max = 80) {
  check(typeof value === 'string' && value.trim() && value.trim().length <= max)
  return value.trim()
}
export const allow =
  (...allowed) =>
  async (req, res, next) => {
    let id
    try {
      id = jwt.verify(
        req.headers.authorization?.split(' ')[1],
        process.env.JWT_SECRET,
        { algorithms: ['HS256'] },
      ).sub
    } catch {
      return res.status(401).json({ error: 'Sign in again' })
    }
    req.user = await User.findOne({ _id: id, active: true })
    check(req.user, 'Account unavailable', 401)
    check(
      !allowed.length || allowed.includes(req.user.role),
      'Access denied',
      403,
    )
    next()
  }
export const customer = allow('Customer'),
  admin = allow('Admin')
export function accounts(api) {
  api.use(
    '/auth',
    rateLimit({
      windowMs: 60000,
      limit: 30,
      message: { error: 'Try again in one minute' },
    }),
  )
  for (const action of ['register', 'login']) {
    api.post('/auth/' + action, async (req, res) => {
      const email = field(req.body.email, 254).toLowerCase()
      const password = req.body.password
      check(
        /^\S+@\S+\.\S+$/.test(email) &&
          typeof password === 'string' &&
          password.length >= 8 &&
          Buffer.byteLength(password) <= 72,
        'Use a valid email and password of at least 8 characters (max 72 bytes)',
      )
      let user
      if (action === 'register') {
        user = await User.create({
          name: field(req.body.name),
          email,
          password: await bcrypt.hash(password, 12),
        })
      } else {
        user = await User.findOne({ email, active: true }).select('+password')
        check(
          user && (await bcrypt.compare(password, user.password)),
          'Invalid credentials',
          401,
        )
      }
      res.json({
        token: jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
          expiresIn: '8h',
        }),
        user: { name: user.name, email, role: user.role, _id: user.id },
      })
    })
  }
  api.get('/me', allow(), (req, res) => res.json(req.user))
  api.get('/users', admin, async (req, res) =>
    res.json(await User.find().sort({ email: 1 })),
  )
  api.patch('/users/:id', admin, async (req, res) => {
    check(
      req.user.id !== req.params.id.toLowerCase(),
      'Cannot change your own access',
    )
    const { active, role } = req.body
    check(
      (active === undefined || typeof active === 'boolean') &&
        (role === undefined || roles.includes(role)),
    )
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { active, role } },
      { returnDocument: 'after', runValidators: true },
    )
    check(user, 'User missing', 404)
    res.json(user)
  })
}
