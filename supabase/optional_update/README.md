# Optional update announcement (normal / important) — step by step

Two kinds, both dismissible ("Remind me later"), nobody is blocked:
- **normal**: small quiet card, repeats every 72 hours. For routine fixes.
- **important**: big sheet with a branded header and a "What's new" list with icons, repeats every 24 hours. For major features.

To block people instead, use `../force_update/`.

## Step 1 — One-time: create the releases tables (migration 0090)
Needs the mandatory table (`0078`) first, which you already have.
Supabase → SQL Editor → paste all of `supabase/migrations/0090_app_release_management.sql` → Run.
It is safe: it only adds tables and columns, and nothing shows until you publish.

## Step 2 — Every release: ship the new version
Wait until it is **live** in the App Store and on Google Play.

## Step 3 — Publish the announcement
Open `1_PUBLISH_OPTIONAL_UPDATE.sql`. Edit only the block at the top:
type (`normal` / `important`), version, platforms, title, description, and up to 4 "What's new" lines with an icon.
Paste the whole file into the SQL Editor → Run. The table at the end must show your release on each platform.

## Step 4 — Test
Open an older build. The announcement appears once after the splash. **Update now** must open the right store page.
"Remind me later" hides it until the interval passes.

## Take it down
Run `2_UNPUBLISH.sql`.

## Good to know
- Only users **below** the version see it. Users already on it see nothing.
- Only builds that contain this feature see it (built after the 0090 code, commit `5404ec4`).
- Somali/Amharic: the screen's fixed text is translated; your title/description/"What's new" lines show in English unless you add translations (tell me and I will add a translations option).
- To make it mandatory later, run `../force_update/1_FORCE_UPDATE.sql`; that screen takes over.
