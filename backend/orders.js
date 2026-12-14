import { Order, statuses } from './models.js'
import { allow, admin, check } from './auth.js'

export function orders(api) {
  api.get('/orders{/:id}', allow(), async (req, res) => {
    const { _id, role } = req.user
    const filter = {}
    if (req.params.id) filter._id = req.params.id
    if (role === 'Customer') filter.user = _id
    if (role === 'Sales Person') filter['items.owner'] = _id
    const records = await Order.find(filter).sort({ createdAt: -1 }).lean()
    const result = records.map((order) => {
      if (role !== 'Sales Person') return order
      const items = order.items.filter((item) => item.owner.equals(_id))
      return {
        _id: order._id,
        status: order.status,
        createdAt: order.createdAt,
        items,
        total: items.reduce((s, i) => s + i.price * i.quantity, 0),
      }
    })
    if (req.params.id) check(result.length, 'Order missing', 404)
    res.json(req.params.id ? result[0] : result)
  })
  api.patch('/orders/:id', admin, async (req, res) => {
    check(statuses.includes(req.body.status))
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { returnDocument: 'after' },
    )
    check(order, 'Order missing', 404)
    res.json(order)
  })
  api.get('/stats', admin, async (req, res) => {
    const [stats] = await Order.aggregate([
      { $group: { _id: null, sales: { $sum: '$total' }, count: { $sum: 1 } } },
    ])
    res.json(stats || { sales: 0, count: 0 })
  })
}
