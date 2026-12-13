import React, { useState, useEffect } from 'react'
import {
  ArrowUpRight,
  Plus,
  Heart,
  SlidersHorizontal,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { api, money } from './api'

const promos = [
  [
    'Sound on.',
    'Make every beat count with Pulse Headphones.',
    'Audio',
    '1505740420928-5e560c06d30e',
    '#ffda38',
  ],
  [
    'In the moment.',
    'Print your favorite memories with Pocket Instant.',
    'Cameras',
    '1526170375885-4d8ecf77b99f',
    '#d7d6de',
  ],
  [
    'Right on time.',
    'Discover the clean lines of Orbit Watch.',
    'Wearables',
    '1523275335684-37898b6baf30',
    '#dedede',
  ],
]
function Banner({ choose }) {
  const [index, set] = useState(0)
  const [title, description, category, id, color] = promos[index]
  return (
    <section
      className="hero"
      style={{
        backgroundColor: color,
        '--tone': color,
        backgroundImage: 'url(/images/' + id + '.jpg)',
      }}
    >
      <div className="copy">
        <b className="eyebrow">THE LUMOS EDIT &nbsp; / &nbsp; 0{index + 1}</b>
        <h1>{title}</h1>
        <p>{description}</p>
        <button className="dark" onClick={() => choose(category)}>
          Shop {category.toLowerCase()} <ArrowUpRight size={17} />
        </button>
      </div>
      <div className="slides">
        {[ChevronLeft, ChevronRight].map((Icon, i) => (
          <button
            key={i}
            aria-label={i ? 'Next slide' : 'Previous slide'}
            onClick={() => set((index + (i ? 1 : 2)) % 3)}
          >
            <Icon size={18} />
          </button>
        ))}
      </div>
    </section>
  )
}
export function Grid({ items, shop, action, user, navigate }) {
  if (!items.length) return <p className="empty">No items here yet.</p>
  const customer = !user || user.role === 'Customer'
  return (
    <div className="grid">
      {items.map((item) => {
        const { _id: id, name, image, category, price } = item
        const saved = shop.products.some((p) => p._id === id)
        const added = shop.items.some((i) => i.product._id === id)
        return (
          <article key={id}>
            <div className="photo">
              <img src={image} alt={name} />
              {customer && (
                <button
                  className="save"
                  aria-label={(saved ? 'Unsave ' : 'Save ') + name}
                  onClick={() => action('/wishlist/' + id, { saved: !saved })}
                >
                  <Heart size={18} fill={saved ? '#ef6553' : 'none'} />
                </button>
              )}
            </div>
            <small>{category}</small>
            <div className="row">
              <div>
                <h3>{name}</h3>
                <strong>{money(price)}</strong>
              </div>
              {customer && (
                <button
                  className="add"
                  aria-label={added ? 'View cart' : 'Add ' + name + ' to cart'}
                  onClick={() =>
                    added
                      ? navigate('Cart')
                      : action('/cart/' + id, { quantity: 1 })
                  }
                >
                  {added ? <Check /> : <Plus />}
                </button>
              )}
            </div>
          </article>
        )
      })}
    </div>
  )
}
export function Catalog({ query, ...props }) {
  const [categories, setCategories] = useState([])
  const [category, choose] = useState('')
  const [range, setRange] = useState({})
  const [show, toggle] = useState(false)
  const [items, set] = useState(null)
  const [error, fail] = useState('')
  useEffect(() => {
    api('/categories')
      .then(setCategories)
      .catch((e) => fail(e.message))
  }, [])
  useEffect(() => {
    let live = true
    const timer = setTimeout(
      () =>
        api(
          '/products?' +
            new URLSearchParams({ q: query.trim(), category, ...range }),
        )
          .then((data) => {
            if (live) {
              set(data)
              fail('')
            }
          })
          .catch((e) => live && fail(e.message)),
      180,
    )
    return () => {
      clearTimeout(timer)
      live = false
    }
  }, [query, category, range])
  return (
    <>
      {!query && (
        <Banner
          choose={(c) => {
            choose(c)
            document.getElementById('catalog').scrollIntoView()
          }}
        />
      )}
      <div id="catalog" className="row title">
        <h2>{query ? 'Search results' : 'Explore products'}</h2>
        <button
          className={show || range.min || range.max ? 'dark' : 'outline'}
          onClick={() => toggle(!show)}
        >
          <SlidersHorizontal size={16} /> Price
        </button>
      </div>
      {show && (
        <div className="filters">
          {['min', 'max'].map((k) => (
            <input
              key={k}
              aria-label={k + ' price'}
              type="number"
              min="0"
              placeholder={k + ' ₹'}
              value={range[k] || ''}
              onChange={(e) => setRange({ ...range, [k]: e.target.value })}
            />
          ))}
          <button onClick={() => setRange({})}>Reset</button>
        </div>
      )}
      <div className="tabs">
        {['', ...categories].map((c) => (
          <button
            key={c}
            className={category === c ? 'dark' : ''}
            onClick={() => choose(c)}
          >
            {c || 'All products'}
          </button>
        ))}
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : items ? (
        <Grid items={items} {...props} />
      ) : (
        <p>Loading…</p>
      )}
    </>
  )
}
