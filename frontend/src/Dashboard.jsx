import React, { useEffect, useState } from 'react'
import { api, money } from './api'

function Inventory({ records, mutate }) {
  const [edit, set] = useState(null)
  function save(e) {
    e.preventDefault()
    const { name, category, price, image } = e.target.elements
    const fields = new URLSearchParams({
      name: name.value,
      category: category.value,
      price: price.value,
    })
    mutate(
      '/products' + (edit ? '/' + edit._id : '') + '?' + fields,
      edit ? 'PUT' : 'POST',
      image.files[0],
      () => {
        e.target.reset()
        set(null)
      },
    )
  }
  return (
    <>
      <form key={edit?._id || 'new'} className="panel editor" onSubmit={save}>
        {['name', 'category', 'price'].map((k) => (
          <label key={k}>
            {k}
            <input
              required
              name={k}
              type={k === 'price' ? 'number' : 'text'}
              min="1"
              defaultValue={edit?.[k]}
            />
          </label>
        ))}
        <label>
          Image (4 MB)
          <input
            name="image"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required={!edit}
          />
        </label>
        <button className="dark">{edit ? 'Save' : 'Add product'}</button>
        {edit && (
          <button type="button" onClick={() => set(null)}>
            Cancel
          </button>
        )}
      </form>
      {records.map((p) => (
        <div key={p._id} className="line">
          <img src={p.image} alt="" />
          <strong>{p.name}</strong>
          {money(p.price)}
          <button
            onClick={() => {
              set(p)
              window.scrollTo(0, 0)
            }}
          >
            Edit
          </button>
          <button
            onClick={() =>
              confirm('Delete ' + p.name + '?') &&
              mutate('/products/' + p._id, 'DELETE', undefined, () => set(null))
            }
          >
            Delete
          </button>
        </div>
      ))}
    </>
  )
}
export default function Dashboard({ page, user, run }) {
  const [records, set] = useState(null),
    [stats, summary] = useState(null)
  const admin = user.role === 'Admin'
  async function load() {
    set(
      await api('/' + (page === 'Products' ? 'inventory' : page.toLowerCase())),
    )
    if (page === 'Orders' && admin) summary(await api('/stats'))
  }
  useEffect(() => {
    run(load)
  }, [])
  function mutate(path, method, data, done) {
    run(async () => {
      await api(path, method, data)
      done?.()
      await load()
    })
  }
  if (!records) return <p>Loading…</p>
  if (page === 'Products')
    return <Inventory records={records} mutate={mutate} />
  if (page === 'Users')
    return records.map((u) => (
      <div className="line" key={u._id}>
        <strong>{u.name}</strong>
        {u.email}
        <select
          aria-label="Role"
          disabled={u._id === user._id}
          value={u.role}
          onChange={(e) =>
            mutate('/users/' + u._id, 'PATCH', { role: e.target.value })
          }
        >
          {['Customer', 'Sales Person', 'Admin'].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <button
          disabled={u._id === user._id}
          onClick={() =>
            mutate('/users/' + u._id, 'PATCH', { active: !u.active })
          }
        >
          {u.active ? 'Disable' : 'Enable'}
        </button>
      </div>
    ))
  return (
    <>
      {stats && (
        <h3>
          Total sales {money(stats.sales)} · {stats.count} orders
        </h3>
      )}
      {user.role === 'Sales Person' && (
        <p>Showing only your products and subtotals.</p>
      )}
      {!records.length && <p>No orders yet.</p>}
      {records.map((o) => (
        <section className="panel" key={o._id}>
          <div className="row">
            <strong>
              #{o._id.slice(-8)} · {new Date(o.createdAt).toLocaleDateString()}
            </strong>
            {admin ? (
              <select
                aria-label="Order status"
                value={o.status}
                onChange={(e) =>
                  mutate('/orders/' + o._id, 'PATCH', {
                    status: e.target.value,
                  })
                }
              >
                {['Paid', 'Processing', 'Shipped', 'Delivered'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            ) : (
              <b>{o.status}</b>
            )}
          </div>
          {o.items.map((i) => (
            <div className="line" key={i._id}>
              <img src={i.image} alt="" />
              <strong>
                {i.name} × {i.quantity}
              </strong>
              {money(i.price * i.quantity)}
            </div>
          ))}
          <h3>Total {money(o.total)}</h3>
        </section>
      ))}
    </>
  )
}
