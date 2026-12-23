# Plax

Plax checks customer identities. A business shares a link, the customer submits their details, a photo of their ID and a selfie, and Plax approves, rejects, or passes the case to a person to decide.

> **The identity checks are simulated.** The sandbox provider does not read the photos. It checks the expiry date and otherwise returns the outcome you pick. Don't collect real IDs until you connect a real provider (see below).

## Run it

You need Node.js 20.19 or newer.

```bash
npm install
npm run setup   # installs the API, creates server/.env, the database and demo data
npm run dev
```

Open http://localhost:5173 and choose **Demo as admin**.

| Page | What it is for |
| --- | --- |
| `/verify/demo` | What a customer sees. No account needed. |
| `/status/<id>` | Where the customer watches for the result |
| `/dashboard` | Cases waiting for you, totals, your customer link |
| `/cases` | Every case, with filters and search |
| `/audit-log` | Who did what, admins only |
| `/settings` | Workspace name, team and password |

Demo accounts: `admin@plax.io` and `reviewer@plax.io`, both with `password123`.

## How a case is decided

Each problem found adds to a risk score from 0 to 100.

| Score | Result |
| --- | --- |
| Below 25 | Approved automatically |
| 25 to 74 | A reviewer decides |
| 75 and above | Rejected automatically |

## Live updates

Signed-in pages keep one connection open to `/api/live`. When a case changes, the server announces its ID and the page reloads what it shows. This lives in memory, so it works with one server (see `server/src/services/liveService.ts`). The customer's status page checks every few seconds instead.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Website and API together, reloading on changes |
| `npm test` | Tests for the case lifecycle and risk rules |
| `npm run typecheck` | Checks types in both halves |
| `npm run seed` | **Deletes everything** and restores the demo data |
| `npm run build` then `npm start` | Production: one server on port 3000 for the website and API |

## Before putting it online

- Set a long random `JWT_SECRET`, and never commit `server/.env`.
- The demo accounts have a public password. Set `DEMO_MODE=false` and remove them if the site holds anything real.
- The database and photos are files on disk, so the host needs persistent storage. Vercel does not have that.
- Camera capture needs HTTPS.

### Pxxl

`pxxl.toml` is already set up: one server runs the website and the API, and creates the database and demo data when it starts. No variables are required.

**On the free plan everything resets when the app redeploys or restarts**, because free projects have no permanent disk. That is fine for a demo. To keep data (Plus plan or higher):

1. Under Compute & Scaling, add a volume with the mount path `/data`.
2. On the Secrets tab, set `DATA_DIR` to `/data`.
3. Redeploy.

Set `DEMO_MODE` to `false` there to leave out the demo workspace. This does not delete demo data that already exists.

## Connecting a real provider

Implement `VerificationProvider` from `server/src/providers/mockProvider.ts` and swap it in at the top of `server/src/services/verificationService.ts`. The sandbox notice and test options disappear from the customer page by themselves. A real provider will need the photos as well, so extend `ProviderInput` with them.

## Where things are

```
src/            Website (Vue 3, Tailwind)
  views/        One file per page
  components/   Shared pieces
  lib/          API client, sign-in state, wording and formatting
server/
  src/app.ts    Every API route
  src/services/ What the routes do
  src/domain/   Allowed status changes
  src/engine/   Risk scoring
  prisma/       Database schema
```
