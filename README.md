# Tally

A shared expense tab you can split via a URL. No signup, no login — whoever
has the link (or the tab code) can add expenses, add people, and record
payments.

## How it's built

- `public/index.html` — the entire frontend (no build step, no framework)
- `api/group.js` — one serverless function that reads/writes a tab's data
- Data is stored in **Upstash Redis** as a single JSON blob per tab, under
  the key `tally:group:<CODE>`
- Your name and "recent tabs" list are stored in your browser's
  `localStorage`, not on the server

## Deploy it yourself

### 1. Create the database

You need a free Redis database to hold the tab data:

1. Go to the [Vercel dashboard](https://vercel.com/dashboard) → your project
   (or create the project first by importing this folder, see step 2) →
   **Storage** tab → **Marketplace Database Providers** → **Upstash** →
   create a Redis database, and connect it to this project.
2. Vercel will add environment variables automatically. Depending on how
   the integration is configured, you'll end up with **either**:
   - `REDIS_URL` (a standard `redis://` / `rediss://` connection string), or
   - `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` (or the
     `KV_REST_API_*` equivalents)

   `api/group.js` checks for both and uses whichever is present, so either
   form works — no need to rename anything.
3. **Redeploy after connecting the database.** Vercel only injects new env
   vars into deployments created after they were added, so if you connected
   the database after your first deploy, trigger a new one (push a commit,
   or run `vercel --prod` again).

### 2. Deploy to Vercel

**Option A — Vercel CLI (fastest):**
```bash
npm install -g vercel   # if you don't have it
cd tally-app
vercel                  # first deploy, follow the prompts
vercel --prod           # promote to production
```

**Option B — GitHub:**
1. Push this folder to a new GitHub repo.
2. In the Vercel dashboard, "Add New Project" → import that repo.
3. No build settings needed — Vercel will detect the static `public/`
   folder and the `api/` functions automatically ("Other" framework preset).
4. Attach the Upstash database as in step 1, then deploy.

### 3. Try it

Once deployed, open your Vercel URL, create a tab, and share the link
(it'll look like `https://your-app.vercel.app/#g=AB12CD`) with your group.
Everyone who opens it is reading and writing the same tab.

## Local development

```bash
npm install
vercel dev
```
`vercel dev` runs both the static file server and the `/api` function
locally, using the same env vars pulled from your linked Vercel project
(run `vercel env pull` first if needed).

## Notes & limitations

- **No access control beyond the code.** Anyone who knows a tab's code can
  read and write it — there's no password. Don't use it for anything
  sensitive.
- **Last write wins.** If two people save at the exact same instant, one
  write can overwrite the other. Fine for casual group use; not built for
  heavy concurrent editing.
- **No real payments.** "Mark as paid" is just a record for tracking —
  no money actually moves.
