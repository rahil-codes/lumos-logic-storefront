# Lumos Logic • Tech store

Full Stack Intern take-home built with React, Vite, JavaScript, CSS, Node.js 24, Express 5, MongoDB and Mongoose. Authentication uses bcrypt and JWT. Products use Cloudinary. Checkout accepts Razorpay test keys only.

| Live service | URL |
| --- | --- |
| Vercel storefront | Pending approval and deployment |
| Render API | Pending approval and deployment |

## Run locally

Use Node 24.11+ within the 24.x line and npm. Start at the repository root. No provider account is needed to browse, log in or run the automated suite.

```sh
npm ci --prefix backend
npm ci --prefix frontend
npm run demo --prefix backend
```

The demo uses a temporary single-node MongoDB replica set. It downloads MongoDB 7.0.24 on first use. If an appropriate local binary is already available, run `export MONGOMS_SYSTEM_BINARY=/absolute/path/to/mongod` before running demo or tests. In this workspace the temporary binary was placed at `/tmp/mongod`. Stop with Ctrl+C. Restarting creates a fresh database and password. Use a new tab or sign out after a restart.

In a second terminal at the repository root run the following and open http://localhost:5173. Leave ports 5000 and 5173 free before starting.

```sh
npm run dev --prefix frontend
```

### Demo access

Click **Sign in** and use the generated password printed by the demo process. These accounts are for private, isolated testing only. Never reuse a personal password, expose this database publicly or commit a password. Use separate private browser sessions for comparisons.

| Email | Role | Try |
| --- | --- | --- |
| customer@lumos.test | Customer | Save a product, edit Cart and open Orders |
| seller@lumos.test | Sales Person | Edit Studio Wireless in Products and inspect Orders |
| seller2@lumos.test | Sales Person | Inspect the separate inventory including Orbit Watch |
| admin@lumos.test | Admin | Manage Products and Users, see sales and change status in Orders |

### Persistent local data

Use a local replica set named rs0 or a dedicated test Atlas cluster supporting transactions. For a local installation with mongod and mongosh, run the first block in its own terminal.

```sh
mkdir -p /tmp/lumos-db
mongod --dbpath /tmp/lumos-db --replSet rs0 --bind_ip 127.0.0.1
```

Initialize a new replica set once. Wait for a primary before seeding. For Atlas skip the mongod and mongosh commands and set MONGODB_URI in the ignored backend/.env.

```sh
mongosh --eval 'rs.initiate()'
cd backend
cp -n .env.example .env
```

Generate independent random values with `openssl rand -hex 32` for JWT_SECRET and DEMO_PASSWORD. Set them in backend/.env. Start with an empty test database. The seed inserts missing accounts and demo products and preserves existing account passwords and roles. Remove DEMO_PASSWORD from the file after seeding and keep it privately for sign-in. Never run the demo seed on production data.

```sh
npm run seed
npm run dev
```

Start the same frontend as above. A standalone MongoDB server cannot complete checkout transactions.

## Configuration

Both directories contain .env.example. Copy only to a local ignored .env or use the host's environment settings. Restart processes after changing values.

| Backend name | Value |
| --- | --- |
| MONGODB_URI | Required by seed and normal server. Local default in the example or an Atlas URI including the database name |
| JWT_SECRET | Required by normal server, at least 32 characters |
| FRONTEND_ORIGIN | Exact browser origin, local http://localhost:5173 or HTTPS Vercel origin without path or trailing slash |
| PORT | Local 5000, assigned by Render in deployment |
| NODE_ENV | Set to production on Render |
| DEMO_PASSWORD | Persistent seed only, at least 12 characters and at most 72 bytes |
| CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET | Dedicated test cloud for adding or replacing images |
| RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET | Test pair with rzp_test_ prefix on the ID. Enable automatic capture in test mode |

Only the public **VITE_API_URL** goes in frontend/.env or Vercel. Default is http://localhost:5000/api. Use the Render HTTPS URL ending in /api with no trailing slash for deployment. Vite embeds this value at build time. The demo command supplies its own database, password, signing key and port. It can use provider settings from backend/.env.

## Feature status and validation

- Implemented customer-only signup, login, admin role and account controls, owner-scoped product management and responsive catalog with keyword, category and whole-INR price filters.
- Implemented personal cart, quantity badge, wishlist, verified checkout, customer history, seller-only order lines and subtotals, admin order updates and aggregate sales.
- Cloudinary upload and Razorpay capture checks are wired. Provider calls were mocked in tests. Real test-provider validation is pending. Without configuration the respective API returns a configuration error. There is no simulated success button in the storefront.

Stop local servers before the browser test. Use an installed Chromium or set CHROME_PATH. Browser tests write the screenshots below. API tests start isolated MongoDB and use Supertest. The browser suite starts Vite and Express itself.

```sh
npm test --prefix backend
CHROME_PATH=/usr/bin/chromium npm run browser --prefix backend
npm run build --prefix frontend
```

## Screenshots

Captured locally in Chromium. The order shown used a simulated payment.

![Desktop catalog](docs/catalog.png)

<img src="docs/mobile.png" width="300" alt="Mobile product grid"> <img src="docs/history.png" width="300" alt="Customer history after mocked checkout">

Demo photos come from Unsplash. Each filename under frontend/public/images retains the source ID for the source URL pattern `https://images.unsplash.com/photo-{id}`.

## Release guide

No remote publication or deployment has been performed. After approval, publish main and feature/storefront to the intended GitHub repository and open a pull request from feature/storefront into main. Include the verification results and screenshots. Deploy the reviewed revision only after approval.

1. Prepare an isolated Atlas database and a least-privilege database user. Allow the Render service's outbound addresses. Keep demo credentials off public deployments. For privileged testing in a private staging database, register separate test users and use Atlas to set one verified test user's role to Admin. Use **Users** to promote sellers.
2. Configure Render Web Service with root **backend**, Node 24, build `npm ci --omit=dev`, start `npm start`, health path **/api/health**. Set NODE_ENV, MONGODB_URI, JWT_SECRET, FRONTEND_ORIGIN and the five provider variables above. Use the reserved Vercel HTTPS origin. Leave PORT to Render. The app expects one trusted proxy hop in production.
3. Configure Vercel with root **frontend**, preset Vite, Node 24, install `npm ci`, build `npm run build`, output **dist**. Set VITE_API_URL to the actual Render endpoint including /api. Verify the assigned Vercel domain matches FRONTEND_ORIGIN exactly, updating Render if needed. Redeploy Vercel when the API URL changes. Navigation uses React state at the site root.
4. Check GET /api/health for {"ok":true}, then GET /api/products for database access. Check browser preflight returns the configured origin and unrelated sites receive no matching CORS permission. Verify unauthenticated /api/users returns 401 and customer access returns 403.
5. In isolated staging, upload a small JPEG as a seller and verify MongoDB stores a Cloudinary HTTPS URL. Confirm a second seller cannot update it. As a customer, add items from both sellers. Cancel once and verify the cart survives. Complete checkout with Razorpay's documented **test** payment method, verify captured status and matching amount in the test dashboard, empty cart, one history entry, correct seller subtotals and admin sales. Update shipping status and check customer history. Never use live keys or real payment details.

See [the implementation report](IMPLEMENTATION_REPORT.md) for code paths, trade-offs and limitations.
