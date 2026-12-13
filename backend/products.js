import express from 'express'
import { v2 as cloud } from 'cloudinary'
import { Product } from './models.js'
import { allow, check, field } from './auth.js'

const staff = allow('Admin', 'Sales Person')
const scope = (user) => (user.role === 'Admin' ? {} : { owner: user._id })
const details = (body) => {
  const { price } = body
  check(
    Number.isSafeInteger(price) && price >= 1 && price <= 500000,
    'Enter a whole rupee price from 1 to 500000',
  )
  return { name: field(body.name), category: field(body.category, 35), price }
}
async function owned(req, res, next) {
  req.product = await Product.findOne({
    _id: req.params.id,
    ...scope(req.user),
  })
  check(req.product, 'Product unavailable', 404)
  next()
}
async function upload(file) {
  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = process.env
  check(
    cloud_name && api_key && api_secret,
    'Cloudinary is not configured',
    503,
  )
  cloud.config({ cloud_name, api_key, api_secret })
  return new Promise((resolve, reject) => {
    cloud.uploader
      .upload_stream(
        {
          folder: 'lumos',
          resource_type: 'image',
          allowed_formats: ['jpg', 'png', 'webp', 'jpeg'],
        },
        (err, result) => {
          if (err)
            return reject(
              Object.assign(Error('Image upload failed'), { status: 502 }),
            )
          resolve(result.secure_url)
        },
      )
      .end(file)
  })
}
export function products(api, { uploadImage = upload }) {
  api.get('/categories', async (req, res) =>
    res.json((await Product.distinct('category')).sort()),
  )
  api.get('/products', async (req, res) => {
    const { q, category, min, max } = req.query,
      filter = {}
    if (q) filter.name = { $regex: RegExp.escape(field(q)), $options: 'i' }
    if (category) filter.category = field(category)
    for (const [value, key] of [
      [min, '$gte'],
      [max, '$lte'],
    ]) {
      if (value) {
        check(
          typeof value === 'string' && Number.isFinite(+value) && +value >= 0,
          'Invalid price',
        )
        filter.price ??= {}
        filter.price[key] = +value
      }
    }
    res.json(await Product.find(filter).sort({ createdAt: -1 }))
  })
  api.get('/inventory', staff, async (req, res) =>
    res.json(await Product.find(scope(req.user)).sort({ createdAt: -1 })),
  )
  const file = express.raw({
    type: ['image/jpeg', 'image/png', 'image/webp'],
    limit: '4mb',
  })
  async function save(req, res) {
    const data = details({ ...req.query, price: Number(req.query.price) })
    if (Buffer.isBuffer(req.body) && req.body.length)
      data.image = await uploadImage(req.body)
    if (req.product) {
      Object.assign(req.product, data)
      return res.json(await req.product.save())
    }
    check(data.image, 'Select a JPEG, PNG or WebP image up to 4 MB')
    res.status(201).json(await Product.create({ ...data, owner: req.user._id }))
  }
  api.post('/products', staff, file, save)
  api.put('/products/:id', staff, owned, file, save)
  api.delete('/products/:id', staff, owned, async (req, res) => {
    await req.product.deleteOne()
    res.json({ ok: true })
  })
}
