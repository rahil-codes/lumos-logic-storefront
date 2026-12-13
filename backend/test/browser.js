import { chromium } from 'playwright-core'
import { fixture } from './fixture.js'
import { createServer } from '../../frontend/node_modules/vite/dist/node/index.js'
import { once } from 'node:events'
import assert from 'node:assert/strict'

const f = await fixture()
let browser, vite, server
try {
  server = f.app.listen(5000, '127.0.0.1')
  await once(server, 'listening')
  vite = await createServer({
    root: '../frontend',
    server: { port: 5173, strictPort: true },
  })
  await vite.listen()
  browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  })
  const page = await browser.newPage({ viewport: { width: 1360, height: 940 } })
  page.setDefaultTimeout(10000)
  page.on('pageerror', (e) => console.error(e.message))
  await page.exposeFunction('mockPayment', f.proof)
  await page.route('https://checkout.razorpay.com/**', (route) =>
    route.fulfill({
      contentType: 'application/javascript',
      body: 'window.Razorpay=class {constructor(options){this.options=options}async open(){this.options.handler(await window.mockPayment(this.options.order_id))}}',
    }),
  )
  await page.goto('http://localhost:5173')
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  await page.locator('article').first().waitFor()
  await page.evaluate(() =>
    Promise.all([...document.images].map((i) => i.decode())),
  )
  await page.screenshot({ path: '../docs/catalog.png' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: '../docs/mobile.png' })
  assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
  await click('Sign in')
  await page.getByLabel('Email').fill('customer@lumos.test')
  await page.getByLabel('Password').fill(f.password)
  await page
    .locator('form')
    .getByRole('button', { name: 'Sign in', exact: true })
    .click()
  await page.getByRole('button', { name: 'Orders' }).waitFor()
  await click('Audio')
  await click('Add Studio Wireless to cart')
  await page.getByRole('button', { name: 'View cart' }).waitFor()
  await click('Cart')
  await click('Checkout • Razorpay test')
  await page.getByText('Paid', { exact: true }).waitFor()
  await page.getByText('Studio Wireless × 1').waitFor()
  await page.screenshot({ path: '../docs/history.png' })
  console.log('Chromium customer flow passed with mock Razorpay')
} finally {
  await browser?.close()
  await vite?.close()
  server?.close()
  await f.stop()
}
