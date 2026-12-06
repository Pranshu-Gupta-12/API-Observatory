# Go-live checklist (ticket 12)

Everything here is free. None of these sign-ups should ask for a card; if one does, stop and ask.
Sign up with your GitHub account wherever you can: it's quicker, and Render and Vercel need GitHub access anyway.

Keep a private note (not in the repo!) for the values you collect:

| Value | Example | Used in |
| --- | --- | --- |
| A. Neon owner URL | `postgresql://neondb_owner:...@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require` | step 2, Render |
| B. Worker role password | 64 random characters | step 3 |
| C. Worker URL | A with user and password swapped for the Worker role | Cloudflare |
| D. Admin key | 64 random characters | Render, and the dashboard's "Add API" |
| E. Render URL | `https://api-observatory-xxxx.onrender.com` | Vercel |
| F. Cloudflare account ID | 32 characters | GitHub |
| G. Cloudflare API token | shown once | GitHub |

Never paste these into a file in the repo, a commit, an issue or a chat.

---

## 0. Code on `main`

Render, Vercel and the Worker deploy from `main`, so `main` must contain everything from `test-skills` (tickets 01–11).

- [ ] `main` on GitHub shows the commit "Run all tests in GitHub Actions…" (or later).

## 1. Neon (database)

1. Go to **neon.tech** → **Sign up** → continue with GitHub.
2. Create a project: name `api-observatory`, Postgres **17**, region **AWS Asia Pacific (Singapore)**.
3. On the project dashboard click **Connect**. Keep the role `neondb_owner` and database `neondb`. Copy the connection string.
4. In the copied string, delete `&channel_binding=require` if it's there (the backend's driver doesn't need it). Keep `?sslmode=require`. This is **value A**.

- [ ] Check: the string starts with `postgresql://neondb_owner:` and ends with `?sslmode=require`.

## 2. Create the tables on Neon

In PowerShell, from `D:\API-OBSERVABILITY\backend` (paste value A between the quotes):

```powershell
$env:DATABASE_URL = "PASTE-VALUE-A"
```
```powershell
npm run migrate
```
```powershell
Remove-Item Env:DATABASE_URL
```

- [ ] Check: it prints `Applied 2 migration(s): 001_init_schema.sql, 002_worker_monitoring.sql`.

(The last command makes the terminal forget the URL. Your local `.env` is not touched.)

## 3. The Worker's database user

1. Make a password (**value B**):

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
2. In Neon, open **SQL Editor** (left menu). Open `worker/sql/worker-role.sql` in your editor and copy all of it. Paste it in the SQL Editor, replace `replace-with-a-long-random-password` with value B, and click **Run**.
3. Build **value C**: copy value A and replace `neondb_owner:<old password>` with `api_observatory_worker:<value B>`. Everything after `@` stays the same.

- [ ] Check: SQL Editor says the statements ran without errors.

## 4. Admin key

Make **value D** (you'll type it into the dashboard the first time you add an API):

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 5. Render (backend API)

1. Go to **render.com** → **Get Started** → sign up with GitHub.
2. **New +** → **Web Service** → connect GitHub and pick the `API-Observatory` repository.
3. Fill in:
   - Name: `api-observatory` (Render adds random letters if it's taken)
   - Region: **Singapore**
   - Branch: `main`
   - Root Directory: `backend`
   - Runtime: Node
   - Build Command: `npm ci`
   - Start Command: `npm start`
   - Instance Type: **Free**
4. **Environment Variables** → add:
   - `DATABASE_URL` = value A
   - `ADMIN_API_KEY` = value D
   - Do **not** add `ENABLE_LOCAL_CRON` (the Worker does the checks).
5. **Advanced** → Health Check Path: `/health`.
6. **Create Web Service** and wait for "Live" (a few minutes). Copy the URL at the top: **value E**.

- [ ] Check: `VALUE-E/health` in the browser shows `{"success":true,"status":"healthy"}`.
- [ ] Check: `VALUE-E/api/services` shows `{"success":true,"data":[]}`.

## 6. Vercel (dashboard)

1. Go to **vercel.com** → **Sign Up** → Hobby → continue with GitHub.
2. **Add New…** → **Project** → import `API-Observatory`.
3. Fill in:
   - Root Directory: `frontend` (click **Edit**)
   - Framework Preset: Vite (auto-detected)
   - **Environment Variables**: `VITE_API_URL` = value E, with **no** slash at the end
4. **Deploy**. When done, open the URL (`https://api-observatory-xxxx.vercel.app`).

- [ ] Check: the dashboard loads. If Render was asleep you see "waking up the server", then the empty dashboard.
- [ ] Check: **Add API** asks for the admin key (value D) and adds e.g. `https://example.com`. The card shows "Not checked yet".

`VITE_API_URL` is read at build time. If you change it later, redeploy (Deployments → ⋯ → Redeploy).

## 7. Cloudflare (monitoring Worker)

1. Go to **dash.cloudflare.com/sign-up** → sign up (free plan, no domain needed). Confirm your email.
2. **Account ID (value F):** left menu **Workers & Pages**. The Account ID is in the right-hand column (or under **Account home** → ⋯ next to your account → **Copy account ID**).
3. **API token (value G):** top right profile icon → **My Profile** → **API Tokens** → **Create Token** → template **Edit Cloudflare Workers** → **Use template**.
   - Account Resources: Include → your account
   - Zone Resources: Include → All zones
   - **Continue to summary** → **Create Token** → copy it now (it's shown only once).
4. Give the Worker its database URL. From `D:\API-OBSERVABILITY\worker`:

   ```powershell
   npx wrangler login
   ```
   (a browser opens; click **Allow**)
   ```powershell
   npx wrangler secret put DATABASE_URL
   ```
   - If it asks whether to create a Worker called `api-observatory-monitor`, answer **yes**.
   - When asked for the value, paste **value C** and press Enter (nothing is shown while you paste).

- [ ] Check: it prints `Success! Uploaded secret DATABASE_URL`.

## 8. GitHub secrets (automatic Worker deploys)

On GitHub: your repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**, twice:

- `CLOUDFLARE_API_TOKEN` = value G
- `CLOUDFLARE_ACCOUNT_ID` = value F

Then deploy: **Actions** → **CI** → the latest run on `main` → **Re-run all jobs**.

- [ ] Check: all four jobs are green, including **Deploy Worker** (no "Worker not deployed" notice).

## 9. Check that it all works

- [ ] **A Worker run writes logs.** Wait until the next quarter hour (:00, :15, :30, :45) plus a minute, then reload the dashboard. The card shows a status (UP or DOWN) and a time such as "3m ago" instead of "Not checked yet".
- [ ] **Worker health in Cloudflare.** Workers & Pages → `api-observatory-monitor`:
  - **Settings → Trigger Events** lists `*/15 * * * *` and `0 3 * * *`.
  - **Metrics** shows invocations with no errors, and **CPU time** stays under 10 ms (the free limit). Note the number; if it gets close to 10 ms, tell me.
- [ ] **Read-only for visitors.** In a private browser window, adding or deleting an API without the key is refused.

## 10. Tell me

- The Vercel URL (dashboard) and the Render URL (API). They go into the README (ticket 13).
- The CPU time you saw.
- Anything that didn't match this list.

## If something goes wrong

| Symptom | Likely cause |
| --- | --- |
| `npm run migrate` says password authentication failed | Value A copied incompletely; copy it again from Neon → Connect |
| Render deploy fails with `DATABASE_URL is not defined` | The variable's name is misspelled in Render → Environment |
| Dashboard says it can't reach the server, forever | `VITE_API_URL` wrong or has a trailing `/`; fix it in Vercel, then redeploy |
| Cards stay "Not checked yet" after 20 minutes | Worker secret missing or wrong (step 7.4), or the deploy job didn't run (step 8). Cloudflare → Worker → **Logs** shows the error |
| Deploy Worker job fails with an authentication error | Token made from the wrong template, or the account ID is wrong |
