# Mama J's Cookbook

A private family recipe book. Everyone with an account can read every recipe, leave comments, and love a dish. Only the person who wrote a recipe — or a family member they invite — can edit or delete it.

## Stack

- Next.js (App Router) and React server components, with server actions for writes
- TypeScript in strict mode
- Tailwind CSS and shadcn/ui-style components on Radix
- PostgreSQL through Drizzle ORM
- Zod at the form and data boundaries
- Vitest for unit and database tests, Playwright for an end-to-end pass

Local development uses [PGlite](https://pglite.dev/), an embedded PostgreSQL, so the app runs without Docker. Set `DATABASE_URL` to a `postgres://` or `postgresql://` connection string when you want a real Postgres server. The same SQL migrations run either way.

## Run it

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

To fill the book with a sample family:

```bash
npm run db:seed
```

Sign in as `mom@email.sample`, `alex@email.sample`, or `sam@email.sample`. The password is `cookbook-demo`. They belong to the Jackson Family Cookbook. If those accounts were already in the database, the family code is `JACKSON`. Marjorie wrote Sunday gravy and invited Alex to edit it. Sam can read and comment, and cannot change it until invited.

A new family starts its own cookbook from the join page. Someone already in the family shares the family code, shown on the Family page, and the next person uses **Join with a code**. Recipes, comments, and the member list stay inside that cookbook.

Sign-in is the email address on the account. A name such as Mom is not unique, and the welcome note and the password reset both have to go to an inbox that person controls.

Copy `.env.example` to `.env` and fill in `SMTP_HOST` and `EMAIL_FROM` when you want those messages delivered. Until then, `npm run dev` writes them to `data/outbox`. A reset link works once and expires after one hour. Saving a new password signs that account out everywhere else.

```bash
APP_URL=http://localhost:3000
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=you@example.com
SMTP_PASSWORD=app-password
EMAIL_FROM="Mama J's Cookbook <you@example.com>"
```

Copy `.env.example` to `.env` if you want to point at your own Postgres:

```bash
DATABASE_URL=postgresql://localhost:5432/mamajscookbook
```

Migrations in `src/db/sql` apply automatically the first time the app opens the database. Uploads and the local database live in `data/`, which is not committed.

## Who can do what

| Action | Any signed-in member | Invited editor | Recipe author |
| --- | --- | --- | --- |
| Read recipes, comment, like | Yes | Yes | Yes |
| Edit or delete a recipe | No | Yes | Yes |
| Invite or remove editors | No | No | Yes |
| Edit a comment | Only their own | Only their own | Only their own |
| Remove a comment | Their own | Their own | Their own, or any comment on their recipe |

Those rules are checked in the data-access functions, and the database rejects a collaborator row unless `invited_by` is the recipe's author. A recipe author cannot be stored as their own collaborator.

## Tests

```bash
npm test
npm run typecheck
npm run lint
npm run test:e2e
```

`npm run test:e2e` installs nothing by itself. Install a browser once with `npx playwright install chromium`.

## Scripts

- `npm run dev` — local app
- `npm run build` / `npm start` — production
- `npm run db:seed` — demo family, refused in production unless `ALLOW_DEMO_SEED=1`
- `npm test` — Vitest, including an in-memory Postgres integration test
