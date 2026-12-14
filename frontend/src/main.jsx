import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Sun,
  Search,
  Heart,
  ShoppingBag,
  LogOut,
  UserRound,
  Trash2,
} from 'lucide-react'
import { api, money, launch } from './api'
import { Catalog, Grid } from './Shop'
import Dashboard from './Dashboard'
import './style.css'

function Auth({ login }) {
  const [register, set] = useState(false)
  return (
    <form
      className="panel auth"
      onSubmit={(e) => {
        e.preventDefault()
        login(
          register ? 'register' : 'login',
          Object.fromEntries(new FormData(e.target)),
        )
      }}
    >
      <h2>{register ? 'Create account' : 'Sign in'}</h2>
      {register && (
        <label>
          Name
          <input required name="name" />
        </label>
      )}
      <label>
        Email
        <input required name="email" type="email" />
      </label>
      <label>
        Password
        <input required name="password" minLength={8} type="password" />
      </label>
      <button className="dark">{register ? 'Register' : 'Sign in'}</button>
      <button type="button" onClick={() => set(!register)}>
        {register ? 'Already registered? Sign in' : 'Create customer account'}
      </button>
    </form>
  )
}
function Cart({ shop, action, user, navigate, refresh, run }) {
  const key = 'payment-' + user._id
  const [pending, set] = useState(sessionStorage[key])
  const [busy, wait] = useState(false)
  async function confirm(data) {
    sessionStorage[key] = JSON.stringify(data)
    set(sessionStorage[key])
    await api('/confirm', 'POST', data)
    sessionStorage.removeItem(key)
    navigate('Orders')
    await refresh()
  }
  async function checkout() {
    wait(true)
    try {
      if (pending) await confirm(JSON.parse(pending))
      else await launch(await api('/checkout', 'POST'), user, confirm)
    } finally {
      wait(false)
    }
  }
  return (
    <>
      {shop.items.map(({ product: p, quantity: q }) => {
        const change = (quantity) => action('/cart/' + p._id, { quantity })
        return (
          <div className="line" key={p._id}>
            <img src={p.image} alt="" />
            <strong>{p.name}</strong>
            <span>{money(p.price * q)}</span>
            <div className="tools">
              <button disabled={q === 1 || busy} onClick={() => change(q - 1)}>
                −
              </button>
              {q}
              <button disabled={busy || q >= 99} onClick={() => change(q + 1)}>
                +
              </button>
              <button
                disabled={busy}
                aria-label="Remove"
                onClick={() => change(0)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        )
      })}
      {!shop.items.length ? (
        <p>Your cart is empty.</p>
      ) : (
        <h3>
          Total{' '}
          {money(
            shop.items.reduce((s, i) => s + i.quantity * i.product.price, 0),
          )}
        </h3>
      )}
      {(pending || !!shop.items.length) && (
        <button disabled={busy} className="dark" onClick={() => run(checkout)}>
          {busy
            ? 'Processing…'
            : pending
              ? 'Retry payment confirmation'
              : 'Checkout • Razorpay test'}
        </button>
      )}
    </>
  )
}

const empty = { items: [], products: [] }
function App() {
  const [page, go] = useState('Shop'),
    [user, setUser] = useState(null),
    [shop, setShop] = useState(empty)
  const [error, fail] = useState(''),
    [query, search] = useState('')
  const customer = user?.role === 'Customer'
  async function run(fn) {
    fail('')
    try {
      await fn()
    } catch (e) {
      fail(e.message)
    }
  }
  function navigate(name) {
    fail('')
    search('')
    go(name)
    window.scrollTo(0, 0)
  }
  async function refresh() {
    setShop(await api('/shopping'))
  }
  async function start(person) {
    setUser(person)
    if (person.role === 'Customer') await refresh()
  }
  useEffect(() => {
    if (sessionStorage.token) run(async () => start(await api('/me')))
  }, [])
  function login(type, data) {
    run(async () => {
      const result = await api('/auth/' + type, 'POST', data)
      sessionStorage.token = result.token
      navigate('Shop')
      await start(result.user)
    })
  }
  function action(path, body) {
    if (!user) return navigate('Sign in')
    run(async () => {
      await api(path, 'PUT', body)
      await refresh()
    })
  }
  const props = { user, shop, action, navigate, refresh, run }
  return (
    <>
      <header>
        <nav>
          <button className="brand" onClick={() => navigate('Shop')}>
            <Sun strokeWidth={3} />
            lumos
          </button>
          <div className="search">
            <Search size={19} />
            <input
              placeholder="Search products"
              type="search"
              value={query}
              onChange={(e) => {
                go('Shop')
                search(e.target.value)
              }}
            />
          </div>
          <div className="links">
            {user && (
              <>
                {!customer && (
                  <button onClick={() => navigate('Products')}>Products</button>
                )}
                {user.role === 'Admin' && (
                  <button onClick={() => navigate('Users')}>Users</button>
                )}
                <button onClick={() => navigate('Orders')}>Orders</button>
              </>
            )}
            {(!user || customer) && (
              <>
                <button
                  aria-label="Wishlist"
                  onClick={() => navigate(user ? 'Wishlist' : 'Sign in')}
                >
                  <Heart size={21} />
                </button>
                <button
                  aria-label="Cart"
                  onClick={() => navigate(user ? 'Cart' : 'Sign in')}
                >
                  <ShoppingBag size={21} />
                  <b>{shop.items.reduce((s, i) => s + i.quantity, 0)}</b>
                </button>
              </>
            )}
            {user ? (
              <button
                title={user.email + ' · ' + user.role}
                aria-label="Sign out"
                onClick={() => {
                  delete sessionStorage.token
                  setUser(null)
                  setShop(empty)
                  navigate('Shop')
                }}
              >
                <LogOut size={19} />
              </button>
            ) : (
              <button className="dark" onClick={() => navigate('Sign in')}>
                <UserRound size={16} /> Sign in
              </button>
            )}
          </div>
        </nav>
      </header>
      <main>
        {error && (
          <div className="error" role="alert">
            {error}
            <button onClick={() => fail('')}>Dismiss</button>
          </div>
        )}
        {page !== 'Shop' && page !== 'Sign in' && (
          <div className="title row">
            <h2>{page}</h2>
            <button onClick={() => navigate('Shop')}>Back to shop</button>
          </div>
        )}
        {page === 'Shop' ? (
          <Catalog {...props} query={query} />
        ) : page === 'Sign in' ? (
          <Auth login={login} />
        ) : page === 'Cart' ? (
          <Cart {...props} />
        ) : page === 'Wishlist' ? (
          <Grid {...props} items={shop.products} />
        ) : (
          <Dashboard key={page} page={page} {...props} />
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')).render(<App />)
