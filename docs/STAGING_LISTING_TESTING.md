# Staging: listing creation and editing tests

Written 2026-12-05 for the category expansion + bicycle-gears release. **Status: prepared, nothing run against a staging project, because none exists.**

## 0. What is missing (stop here until it exists)

The only Supabase project that exists is **production** (`waksddinkjbrggxkfofk`, the only ref in `.env`, `web/.env.local` and `supabase/.temp`). To test against staging the owner must provide:

1. A **second Supabase project** (staging). The free plan's two-project limit was the earlier blocker (see `OFFLINE_RELEASE_AUDIT_2026-10-19.md`, `STAGING_COST_AND_RESOURCE_PLAN.md`); either a paid slot or pausing/deleting an unused free project is needed. Nothing here creates one.
2. From that project, the **URL** and the **anon (publishable) key**. The service-role key is not needed by anything in this document.
3. Two **Auth users** in that project (section 3), created in its dashboard with *Auto confirm*.
4. Permission to run the migration chain in it (section 2).

Until then the only available evidence is the local one in section 6: unit tests plus a real-Postgres (PGlite) run of the same migration chain. That is **not** staging verification and must not be reported as such.

## 1. Environment variables (names only; never commit values)

Template: [`.env.staging.example`](../.env.staging.example). Copy it to `.env.staging.local` (already ignored by the `.env*.local` rule). Shell variables take precedence over `.env` / `web/.env.local` for both Expo and Next, so exporting them is enough and the production `.env` is never edited.

| Variable | Used by | Notes |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` | mobile app (`npx expo start`) | staging URL / anon key |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | website (`cd web && npm run dev`) | same staging project |
| `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY` | `scripts/staging-listing-smoke.mjs` | same values again; separate names so the script can never pick up the production `.env` |
| `STAGING_CONFIRM=staging-only` | the smoke script | deliberate typed confirmation |
| `STAGING_SELLER_EMAIL`, `STAGING_SELLER_PASSWORD` | the smoke script | the seller account of section 3 |
| `STAGING_IMAGE_URL` | the smoke script (optional) | any https image URL the project accepts; the default is not fetched |

Photo upload needs Cloudflare R2 + the `r2-presign` edge function (secrets `R2_*`, see `.env.example`). Listing create/edit **does not need them**: the smoke script and fixtures use a placeholder URL. Test real photo upload only when a staging R2 bucket exists, and never with the production bucket (`STAGING_COST_AND_RESOURCE_PLAN.md` §2: the Worker config can still point at the production bucket).

## 2. Migrations

Apply every file in `supabase/migrations/` in numeric order to the empty staging project (`0001` … `0084`, then `0090`; `0085`–`0089` live in `supabase/proposed/` and are deliberately not in the chain). The same chain is replayed from empty by `supabase/tests/harness/db.mjs` for each of the 47 database suites, so an order or syntax problem would already show there.

What listing create/edit specifically depends on:

| Migration | Why it matters here |
|---|---|
| 0001–0045 | base schema: `listings`, RLS, profiles |
| **0049** | `validate_listing_attributes` trigger: whole-number ranges for `gears` (1–30), `mileage`, `battery`… This is the rule that rejects `Single speed` / `30+` on new data. Live in production since 2026-10-23 (`supabase/MIGRATION_STATUS.md`). |
| 0073 | `image_hashes` column the current client sends on publish |
| 0064–0070, 0075, 0076 | account identity / business presentation read by the listing page |
| 0079–0084 | seller discounts (price edits are locked while a discount runs) |
| 0090 | app release management (not needed for listings) |

The category expansion itself needs **no migration**: categories, subcategories, pick-lists and their translations are client-side. Only the ten numeric keys in 0049 are validated by the database.

Optional, not part of this release: `supabase/proposed/0091_legacy_attribute_tolerance.sql` (section 5 of `CATEGORY_STABILIZATION_REPORT.md`).

## 3. Test accounts

Create in the staging dashboard (Authentication → Users → Add user, *Auto confirm*):

| Account | Email | Purpose |
|---|---|---|
| Seller | `staging-seller@suuqiye-staging.invalid` | creates and edits listings; owner of the fixtures. The exact address matters: `supabase/staging/legacy_listing_fixtures.sql` finds the seller by it. |
| Buyer | `staging-buyer@suuqiye-staging.invalid` | opens another seller's listing detail, searches, favourites; proves a non-owner cannot edit |
| (optional) Staff | any | only if you also test moderation; give it the staff role per `docs/SEARCH_MODERATION_CHECKLIST.md` |

Use a throw-away password. Do **not** create these addresses in production (the fixture file's safety depends on it).

## 4. Test data

1. Locations: the staging project needs the approved cities used by the forms (migration 0032 directory; `scripts/build-locations-seed.js`). The smoke script uses city `Hargeisa`.
2. Legacy listings: run `supabase/staging/legacy_listing_fixtures.sql` once in the staging SQL editor. It plants 7 listings written the way older versions of the form wrote them (bicycle gears `Single speed` and `30+`, an old payload, `furnished: Yes`, typed size/material, a `12.9"+` tablet) under the seller account. If the seller does not exist in that project it inserts **nothing**, so pasting it into the wrong project is harmless. Remove with `delete from public.listings where title like '[STAGING LEGACY]%';`.
3. Fresh listings: created by the smoke script and by hand (section 5), titled `[STAGING TEST] …`.

## 5. How to run the tests

### 5.1 Automated, against staging (create / edit / reject)

```bash
set -a; . ./.env.staging.local; set +a        # your filled-in copy
node scripts/staging-listing-smoke.mjs
```

It refuses to run unless `STAGING_CONFIRM=staging-only`, the URL is https and the project ref is not production (exit code 2, nothing sent). Then it signs in as the seller and: creates bicycles with gears `1`, `21`, `30`; checks the database **rejects** gears `Single speed`, `30+`, `31` on new data; edits gears and price; creates a phone, an apartment and a pickup; checks a non-numeric mileage is rejected; deletes everything it created. Expected output is a list of `PASS` lines and `all checks passed`.

> The script's guards were exercised locally (missing variables, production URL, http URL). Its network part has **never been run**; the first run against staging is its first test. If a column or policy differs, it will fail loudly rather than pass silently.

### 5.2 By hand, in the app (the part automation cannot see)

Point the app at staging (`set -a; . ./.env.staging.local; set +a; npx expo start`, and `cd web && npm run dev`), sign in as the seller, then:

1. **Create**: Sell → Sports → Bicycles. Gears shows *Single speed, 3 gears, 6 gears … 30 gears*. Publish with *Single speed*, then open the listing: Gears reads **Single speed**. In the database `attributes->>'gears'` is `1`.
2. **Edit**: open the fixture `[STAGING LEGACY] Single speed bicycle` → Edit. Gears is pre-selected as **Single speed** (one chip, not two). Change the brand, save: succeeds, stored gears is now `1`.
3. **Legacy 30+**: open `[STAGING LEGACY] 30+ gears bicycle` → detail shows **30+ gears**. Edit and change only the brand, save: **today this fails** (0049 refuses the unchanged `30+`; see the report). Choose *30 gears* and it saves. After applying 0091 in staging, saving without touching gears succeeds and keeps `30+`.
4. **Other legacy rows**: detail pages of the other fixtures show every stored value (`5 tons`, `Yes`, `Large`, `12.9"+`) and edit keeps them.
5. **Search**: search "bicycle" while signed in as the buyer: all bicycle fixtures are listed (search matches titles). Specification text (e.g. `Giant`) is not searched; the five filter chips are unrelated to specifications.
6. Repeat 1–2 on the website and in Somali and Amharic (counts show English until the translations are reviewed).

### 5.3 Local, no staging needed (what exists today)

```bash
npm test                                   # 1060 tests incl. tests/bicycleGears.test.ts, tests/categoryExpansion.test.ts
# real Postgres (PGlite), full migration chain, no network:
#   mkdir <scratch> && cd <scratch> && npm init -y && npm i @electric-sql/pglite
PGLITE_DIR=<scratch>/node_modules/@electric-sql/pglite node supabase/tests/legacy_gears.test.mjs
PGLITE_DIR=<scratch>/node_modules/@electric-sql/pglite node supabase/tests/run-all.mjs     # all 47 suites
```

## 6. What counts as staging-verified

Only sections 5.1 and 5.2 run against a real separate project. Record for each item: date, project ref (must differ from `waksddinkjbrggxkfofk`), account, result, screenshot. Anything without that record is **not** staging-verified.
