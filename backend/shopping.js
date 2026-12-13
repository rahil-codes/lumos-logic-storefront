import { Cart, Wishlist, Product } from './models.js'
import { customer, check } from './auth.js'

export function shopping(api) {
  api.get('/shopping', customer, async (req, res) => {
    const user = req.user._id
    const cart = await Cart.findOne({ user }).populate('items.product')
    const list = await Wishlist.findOne({ user }).populate('products')
    res.json({
      items: cart?.items.filter((i) => i.product) || [],
      products: list?.products || [],
    })
  })
  api.put('/cart/:id', customer, async (req, res) => {
    const user = req.user._id,
      product = req.params.id
    const { quantity } = req.body
    check(
      Number.isInteger(quantity) && quantity >= 0 && quantity <= 99,
      'Quantity must be between 0 and 99',
    )
    if (quantity)
      check(await Product.exists({ _id: product }), 'Product unavailable', 404)
    const cart = (await Cart.findOne({ user })) || new Cart({ user })
    const item = cart.items.find((i) => i.product.equals(product))
    if (!quantity)
      cart.items = cart.items.filter((i) => !i.product.equals(product))
    else if (item) item.quantity = quantity
    else cart.items.push({ product, quantity })
    await cart.save()
    res.json({ ok: true })
  })
  api.put('/wishlist/:id', customer, async (req, res) => {
    const { saved } = req.body
    check(typeof saved === 'boolean')
    if (saved)
      check(
        await Product.exists({ _id: req.params.id }),
        'Product unavailable',
        404,
      )
    await Wishlist.updateOne(
      { user: req.user._id },
      { [saved ? '$addToSet' : '$pull']: { products: req.params.id } },
      { upsert: saved },
    )
    res.json({ ok: true })
  })
}
