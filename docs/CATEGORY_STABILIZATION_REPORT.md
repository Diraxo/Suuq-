# Category stabilization before release — report

2026-12-05. Nothing committed, pushed, deployed or published. No production credential was used and production was not touched. **No staging project exists, so nothing here is staging-verified.**

## 1. Bicycle gears (Task 1)

**Stored value** stays a number (`1, 3, 6, 7, 18, 21, 24, 27, 30`; the database trigger from 0049 accepts whole numbers 1–30). **Displayed** per field, not globally:

| Stored | Shown (English) |
|---|---|
| `1` | Single speed |
| `3 … 30` | `3 gears` … `30 gears` |
| legacy `Single speed` | Single speed |
| legacy `30+` | 30+ gears |

How: `CategoryField.optionLabels` (stored value → English label) and `fieldOptionText(t, field, option)` in `sellText`, used by the mobile `DynamicField`, the web `SellField` and the shared `attributeRows` (detail page, preview, admin view). The translation key `post.fieldOptions.1` is untouched, so bedrooms etc. still show `1`. A test pins that.

Translations: `Single speed` already existed in so/am (`Xawaare keliya`, `አንድ ጊርስ`). Nine new keys (`3 gears` … `30+ gears`) are English placeholders in so/am, listed in `locales/pending-review.json` and `docs/CATEGORY_EXPANSION_TRANSLATION_REVIEW.csv`, following the project's rule that unreviewed translations are not invented.

### Legacy values: what happens, measured

| | `Single speed` | `30+` |
|---|---|---|
| Detail page | shows "Single speed" | shows "30+ gears" |
| Edit form opens | **rewritten to `1`** (identical meaning, lossless) via `legacyAliases` + `normalizeLegacyValues`; no duplicate chip | kept as an extra legacy chip, **never converted to 30** |
| Save | accepted by app and database; stored as `1` | app keeps `30+`; **the database rejects the save** (see below) |
| New listing | rejected by app and database | rejected by app and database |

**The one real problem (found on a real Postgres, not assumed):** migration 0049's trigger re-validates every numeric attribute on *any* update of `attributes`. Editing the brand of a legacy `30+` listing therefore fails with `Invalid value for gears: digits only`, and nothing is lost (the row is unchanged). 0049 is live in production (`supabase/MIGRATION_STATUS.md`, applied 2026-10-23). `30+` cannot be mapped to a number without changing its meaning ("more than 30").

Options, safest first:

1. **Proposed `supabase/proposed/0091_legacy_attribute_tolerance.sql`** (+ `_ROLLBACK`). The trigger skips a key whose value the UPDATE leaves unchanged; new or changed values are checked exactly as before. No data is rewritten. Proven on PGlite (`supabase/tests/legacy_gears.test.mjs`: the same edit that fails today saves and keeps `30+`; `99`, `many`, `31` and a bad `mileage` are still rejected; rollback restores 0049). **Not applied anywhere; needs your approval.**
2. No migration: the seller must pick a real number to save an edit. Works today, but a seller of an old "30+" bike cannot change a title-unrelated spec without re-answering gears. Acceptable if few such rows exist.
3. Rewriting `30+` to `30` in the data: **rejected** (changes meaning).

**How many rows are affected is unknown** — checking would need production access, which I did not use. Read-only query for you to run in the production SQL editor:

```sql
select attributes->>'gears' as gears, count(*)
from public.listings
where category = 'sports' and subcategory = 'Bicycles'
group by 1 order by 2 desc;
```
Anything other than `1,3,6,7,18,21,24,27,30` is legacy. (Rows with `Single speed` are fixed automatically when edited; rows with `30+` need option 1 or 2.)

## 2. Locale separation (Task 2)

The committed tab-bar commit (36f8f8c) already contains `nav.chatsUnread_one/_other` in `locales/{en,so,am}/translation.json`, so the three locale JSON files contain **only category changes** now (verified: 0 `chatsUnread` lines in their diff). What still mixed the two projects were the generated `web/src/lib/webText/{en,so,am}.ts` (regenerated from the locales by `scripts/sync-web-text.js`, which the tab-bar commit did not run): their first hunk is the tab bar's, the other 6 each are category.

Separated at hunk level without touching either work: `docs/release-split/tabbar-webtext.patch` (3 hunks, 6 lines) and `docs/release-split/category-webtext.patch` (the rest). Proven: each applies alone to HEAD, and HEAD + both = the current working tree, byte for byte, for all three files. To commit the tab bar alone later: `git apply --cached docs/release-split/tabbar-webtext.patch`, commit, then stage the rest. The working tree was not changed by the separation. These two patch files can be deleted after commit.

## 3. Staging readiness (Task 3)

Prepared, **blocked on a staging project** (see the top of `docs/STAGING_LISTING_TESTING.md` for exactly what is needed). Added: that runbook (variables, migrations, accounts, data, how to run), `.env.staging.example`, `scripts/staging-listing-smoke.mjs` (refuses production; guards tested, network part never run), `supabase/staging/legacy_listing_fixtures.sql` (fail-safe, tested on PGlite).

## 4. Legacy detail and search (Task 4)

- **Detail pages**: every old category schema (165 category/subcategory forms, 973 fields, 5,662 stored option/typed values from the shipped version) was replayed against the new schema: **0 field keys missing, 0 `showIf` changes, 0 values not displayed, 0 values not kept on edit**. 70 fields changed from free text to a pick-list (e.g. size, material); an old typed value still displays and is kept on edit (`withStoredValues`). Services' `availableFrom/To` are displayed combined as before (excluded from the per-key check by design). One-off script, scratchpad only; `tests/categoryExpansion.test.ts` keeps the sampled version permanently.
- **Search**: `search_listings` (every version, 0038 → 0081) matches **title only** and never reads `attributes`; there are exactly five filters (verified, boosted today, price reduced, negotiable, posted today), none about specifications. So a legacy specification can neither be missed by nor removed from a filter, and no spec value was ever searchable (a search for `Giant`, a brand stored only in attributes, finds nothing). Pinned by `tests/bicycleGears.test.ts` and `legacy_gears.test.mjs`. If you want spec-aware search, that is new work, not a regression.
- **Editing**: covered above; `Single speed` fixed on edit, `30+` retained by the app and blocked by the database until 0091 or a number choice.

## 5. Verification (Task 5)

| Check | Result |
|---|---|
| TypeScript, app (`tsc --noEmit`) | clean |
| TypeScript, web (`web/`, after `npm ci` there) | clean |
| Lint, files I changed (eslint) | 0 errors; warnings only, all pre-existing in code I did not write (unused `ImagePicker`, unused `VOLTAGE_CHOICES`) |
| Lint, web (`next lint`) | 0 errors, warnings only (pre-existing) |
| `npm test` | **1059 pass, 1 fail** of 1060 (1051 tests before this pass, 1060 now: +9 new gears tests) |
| The 1 failure | `webTranslation: no visible English is hard-coded` — `web/src/app/error.tsx`, `global-error.tsx` (committed) and "Previous/Next photo" in `web/src/app/listing/[id]/page.tsx` (share-link work in the tree). **Not category work; pre-existing; I did not touch it.** |
| Category parity (mobile ⇄ web copies, ORIGINAL_SUBCATEGORIES, brand catalog, translations) | part of `npm test`, passing |
| Legacy compatibility | `tests/bicycleGears.test.ts` (9 tests) + old-vs-new replay above |
| Database suites (47, PGlite real Postgres) | 47/47 pass on the second full run; the first run had one unexplained `legacy_gears` failure (section 6) |
| Mobile export | `expo export --platform android --platform ios`: both bundles built |
| Web production build | `next build` exit 0 (placeholder Supabase env), 50/50 static pages |

## 6. Database suites

**47 of 47 suites pass** on PGlite (a real Postgres engine, full migration chain from empty), including the new `legacy_gears` (11 checks). Not Supabase-hosted behaviour (PostgREST, Auth, Realtime, cron): that is what staging is for.

Honest note: the first full run printed `FAILED: legacy_gears` (the other 46 passed) and its output did not keep the reason. The same suite then passed standalone 4 times and in a complete second run of all 47. I could not reproduce the failure and did not find a cause; treat the new suite as "passes, one unexplained failure seen under load" until it has run in CI a few times.

## 7. Files

Changed by this pass (existing files): `data/categoryFields.ts`, `web/src/lib/categoryFields.ts`, `data/sellText.ts`, `web/src/lib/sellText.ts`, `components/DynamicField.tsx`, `web/src/components/SellField.tsx`, `app/listing/edit/[id].tsx`, `web/src/app/listing/edit/[id]/page.tsx`, `locales/{en,so,am}/translation.json`, `locales/pending-review.json`, `web/src/lib/webText/{en,so,am}.ts` (regenerated with `scripts/sync-web-text.js`), `tests/sellMessages.test.ts` (source-pattern guard now accepts `fieldOptionText(t, field, opt)`), `supabase/tests/run-all.mjs` (+`legacy_gears`), `docs/CATEGORY_EXPANSION_TRANSLATION_REVIEW.csv` (+9 rows).

New: `tests/bicycleGears.test.ts`, `supabase/tests/legacy_gears.test.mjs`, `supabase/proposed/0091_legacy_attribute_tolerance.sql` and `_ROLLBACK.sql`, `supabase/staging/legacy_listing_fixtures.sql`, `scripts/staging-listing-smoke.mjs`, `.env.staging.example`, `docs/STAGING_LISTING_TESTING.md`, `docs/CATEGORY_STABILIZATION_REPORT.md`, `docs/release-split/*.patch`.

Also done: `npm ci` in `web/` (it had no `node_modules`); lockfile unchanged.

## 8. Unresolved

1. `30+` legacy edit is blocked by the database until you choose 0091 or option 2; affected row count unknown.
2. so/am: all category text, plus 9 new gear counts, are English placeholders awaiting native review (`pending-review.json`, CSV).
3. No staging project; mobile and web screens were not looked at on a device or browser (user tests on real devices).
4. The pre-existing hard-coded-English failure in `webTranslation`.
5. Untracked build logs (`.build.log`, `.dev3111.log`, `.preview.log`, `.start.log`) and `supabase/maintenance/app_review_demo_seed.sql` belong to other work; not touched.
6. Prod's live trigger body was not re-read; the claim "0049 is live" rests on `supabase/MIGRATION_STATUS.md` (2026-10-23).

## 9. Before production approval

1. Decide the `30+` option (0091 / none) and run the read-only count query.
2. Native review of so/am (or accept English placeholders for launch).
3. Stand up staging, run `docs/STAGING_LISTING_TESTING.md` §5.1–5.2, record evidence.
4. Fix or consciously waive the hard-coded-English failure (error screens, photo buttons).
5. Commit in separable pieces (tab bar patch first, then category work, share-link, upload resilience, `eas.json`), reviewing `eas.json` and `lib/imageSafety.ts` / `web/src/lib/imageSafety.ts` / `web/src/lib/network.ts` / `web/src/services/r2.ts` diffs that are other sessions' work.
6. Device/browser look at the gear chips and detail rows (long labels like "30+ gears" on a narrow screen).

## 10. Somali translation pass (2026-12-05, after the sections above)

1,697 Somali strings that were English placeholders are now Somali: subcategory names, title examples, field labels, hints, section titles, examples and about 1,500 option labels, including all gear counts ("3 xawaare" … "30+ xawaare"). Written as plain everyday Somali with the loanwords Somali shops actually use (Power Bank, Inverter, Wi-Fi, Pickup, SUV); brand and model names, chip names, units and numbers are deliberately unchanged. A few technical terms keep a short English gloss in brackets where the Somali word alone would be unclear (e.g. "Hinges (xidhka albaabka)").

**These are assistant drafts, not native-speaker reviewed.** They are marked `assistant draft, not native-reviewed` in `docs/CATEGORY_EXPANSION_TRANSLATION_REVIEW.csv` (column `somali`) so a reviewer can go through them. Words I am least sure of: hinges, binoculars, envelope, excavator/crane, sorghum (Hadhuudh), the 22 trade names, and the agricultural and building-material terms.

`locales/pending-review.json` Somali list: 2,379 → 682. The 682 left are strings that are the same in Somali (brands, chip/model names, numbers, units, times) plus the 38 other earlier entries I did not touch. Amharic is untouched (2,379 still English).

**Responsive:** Somali text is usually longer than English, so I made the places that showed option and detail text shrink-safe: choice chips on the app and website now wrap long text inside the chip (`maxWidth: 100%` / `max-w-full break-words`), the key-fact tile label on the listing page can use 2 lines (app) or wrap (web) instead of cutting off. Lists and rows already wrapped. **Not checked on a real phone or browser width.**

Verified after the change: `npm test` 1059/1060 (same single pre-existing failure), app and web `tsc` clean. Not re-run after this pass: web production build, mobile export, database suites (no database or build input changed except JSON text and two small style edits).
