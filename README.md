# Ten15 Men's Prayer Group

A daily prayer and discipleship brotherhood at **10:15 AM Eastern**. Groups never exceed six men.

Live marketing site: https://aeventures.github.io/ten15/
Live app: https://ten15-app.mccastellano.workers.dev/

A project of [Teeotu Inc](https://teeotu.com).

## Product source

The app requirements are distilled from David Valentin's `Ten15 Men executive summary 10 8 26.pdf` in [`docs/PRODUCT_REQUIREMENTS.md`](docs/PRODUCT_REQUIREMENTS.md). The located PDF is 14 pages although it was described as a 9-page document.

## What is built

- React + TypeScript progressive web app
- Cloudflare Worker API using Hono
- Cloudflare D1 relational database with migrations
- Secure member intake and one-time access codes
- HttpOnly session cookies
- Admin review, group creation, assignment, and moderation
- Daily devotional publishing and display
- Group chat
- Prayer board with visibility controls and praise updates
- Testimony submission and approval
- Crisis/basic-needs/Bible/discipleship resources
- Light, Dark, Sanctuary, and Holiday themes across the marketing site and app
- Tenant table foundation for later church white-labeling

## Local development

```bash
pnpm install
printf 'ADMIN_ACCESS_CODE=%s\n' "$(openssl rand -base64 32)" > .dev.vars
chmod 600 .dev.vars
pnpm migrate:local
pnpm build
pnpm dev:worker
```

The Worker serves the built app and API at `http://localhost:8791`.

For frontend hot reload in a second terminal:

```bash
pnpm dev
```

Vite proxies `/api` to the Worker.

## Verification

```bash
pnpm typecheck
pnpm test
pnpm migrate:local
pnpm test:e2e
pnpm build
```

## Deployment

Production is deployed to the `mccastellano` Cloudflare account with the D1 database ID committed in `wrangler.jsonc`. The one-time database/secret setup has already been completed. For a fresh environment or disaster recovery:

1. Authenticate Wrangler with the intended Cloudflare account.
2. Create the D1 database:

   ```bash
   pnpm wrangler d1 create ten15-app
   ```

3. Put the returned `database_id` into `wrangler.jsonc`.
4. Apply migrations:

   ```bash
   pnpm wrangler d1 migrations apply ten15-app --remote
   ```

5. Set the admin secret without exposing it in shell history or source:

   ```bash
   pnpm wrangler secret put ADMIN_ACCESS_CODE
   ```

6. Deploy:

   ```bash
   pnpm deploy
   ```

## Security notes

- `.dev.vars`, `.env`, and generated Worker types are gitignored.
- Member access codes are stored only as PBKDF2 hashes.
- Session tokens are stored only as SHA-256 hashes.
- Admin access is rate-limited and compared using constant-time hash comparison.
- Write endpoints enforce same-origin requests, request-size limits, input validation, secure cookies, CSP, HSTS, and nosniff.
- Private prayer requests are never returned on the public prayer board.
- Public prayer requests and testimonies require admin moderation.
- Administrative and sensitive membership actions are recorded in a metadata-only audit log; prayer and testimony bodies are never copied into audit metadata.

## Repository layout

- `index.html`, `assets/`, `og/` — existing static GitHub Pages marketing site
- `src/client/` — React PWA
- `src/worker/` — Cloudflare Worker API
- `src/shared/` — shared types and zod validation schemas
- `migrations/` — D1 schema migrations
- `docs/PRODUCT_REQUIREMENTS.md` — distilled product requirements
- `test/` — Vitest unit tests
