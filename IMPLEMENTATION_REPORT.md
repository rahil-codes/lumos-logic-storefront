# Implementation report

The implementation follows the supplied written brief. No assessment PDF was present. The repository contains independent frontend and backend npm projects. The product theme is consumer technology, with prices in whole Indian rupees.

## How to demonstrate it

Follow the [local setup](README.md#run-locally). The demo server prints a new password for all four disposable accounts each run. With a persistent seed use the private DEMO_PASSWORD supplied at creation.

1. Sign in as **customer@lumos.test**. Search for Studio, select Audio, set a price range, save a product and add it to Cart. Change quantity and compare the badge and subtotal. With configured Razorpay test keys, finish test checkout and open Orders. Without keys, use the automated browser suite to demonstrate the simulated checkout.
2. Sign out and use **seller@lumos.test**. Products shows this seller's inventory and supports creation, edits and deletion. New images require a configured test cloud. Orders shows only this seller's items. Compare **seller2@lumos.test** with an order containing both Studio Wireless and Orbit Watch.
3. Sign in as **admin@lumos.test**. Products includes both inventories. Users can change another user's role or disable their access. Orders includes sales and paid order count. Change an order to Shipped and sign back in as the customer to see the update.

## Code walkthrough

- **backend/server.js and app.js** connect MongoDB, initialize order indexes and compose Express routes under /api. The service injection parameter lets tests replace network calls without enabling a mock route in the running app.
- **backend/models.js and seed.js** define users, owner-linked products, personal carts and wishlists, pending checkouts and confirmed orders. The seed uses insert-only upserts. Product images for sample data are local paths served by Vite. Uploaded images use only the HTTPS URL returned by Cloudinary.
- **backend/auth.js** hashes passwords with bcrypt at cost 12. Public registration only copies name, email and password. Signed eight-hour tokens identify a user. Every protected call reloads the active account and role, so role changes apply on the next API request. The admin cannot disable or demote their own account.
- **backend/products.js and shopping.js** escape keyword searches, apply category and price constraints, scope seller reads and writes to the authenticated owner and accept raw image bodies up to 4 MB. The app passes product metadata in query fields and streams the file to Cloudinary. Personal lists derive their user from authentication. The API accepts absolute cart quantities from 0 to 99, with zero removing an item.
- **frontend/src/main.jsx, Shop.jsx and Dashboard.jsx** hold account and shopping state, render search and product controls, and display the role-specific views. **api.js** attaches a session token and loads Razorpay Checkout only when needed. A fresh page load restores identity through /me.
- **backend/payments.js** reads populated cart records, calculates the amount in paise, creates a test gateway order and saves a user-bound snapshot. Confirmation checks HMAC-SHA256 over the gateway order ID and payment ID with a constant-time comparison. It matches the signed order to the authenticated customer's checkout and fetches payment details from Razorpay. Only matching captured INR payments for the stored total can create an order.
- **backend/orders.js** restricts customer queries by user ID. Sellers match the stored owner on each purchase line. The response drops other lines, customer and payment identifiers and recalculates the subtotal. Admin statistics aggregate confirmed orders, including orders that have moved past Paid.

## Challenges and fixes

| Issue | Resolution |
| --- | --- |
| Browser totals can be altered and catalog prices can change | Compute server-side totals and freeze price, owner, image, name and quantity at checkout |
| A callback can be retried or race another request | Unique gateway and payment IDs, an existing-order lookup and a transaction protect order creation, cart clearing and pending-record deletion |
| A cart can change in another tab | Optimistic concurrency and a cart version condition preserve the entire edited cart. Review it before buying again |
| Mixed orders could reveal another seller's sales | Filter the response lines and compute seller totals from the filtered snapshot |
| No provider credentials available | Use isolated gateway and upload substitutes in tests. Keep real signature validation, role checks and MongoDB transactions active |

## Verification and limits

The Supertest suite uses a temporary MongoDB replica set and generated test identities. It covers public role injection, current-role enforcement, account disablement, product ownership, filters, mocked upload, personal lists, cross-customer access, seller privacy, live-key rejection, forged signatures, incorrect capture details, concurrent confirmations, changed carts, order updates and stats. Chromium exercises the customer purchase with a mocked Razorpay widget and gateway, then checks seller and admin screens. The screenshots in docs come from that run. Vite builds the production bundle.

Real Cloudinary delivery and Razorpay test capture remain unverified. No live service, GitHub pull request or submission has been created. See the README release checklist.

- Transactions require replica-set support. Test checkout assumes automatic capture. Pending records expire after seven days. If capture is delayed, retry confirmation from Cart in the same tab. Closing the tab can lose the response. There is no webhook reconciliation, so check the provider before starting a new payment after an ambiguous result. Separate payment attempts can create separate gateway orders.
- The demo covers payment and fulfillment status. It has no shipping address collection, inventory reservation, tax calculation or refund processing. Sales are gross confirmed amounts.
- Session storage is accessible to same-origin JavaScript. Signing out removes the local token. Tokens remain valid until expiry unless access is disabled. The UI refreshes roles on reload. Production hardening would include session revocation and a content security policy compatible with checkout.
- Product deletion hides stale shopping references while preserving purchase history. Replaced and deleted images require manual cleanup in the test cloud. Catalog and dashboard lists are unpaginated and intended for small datasets.
