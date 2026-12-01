# Force an app update — step by step

Every release, you only change **one version number** in `1_FORCE_UPDATE.sql`.

## One-time setup (already done)
- Table `app_update_policy` created (migration `0078`).
- Store links set: Google Play `id=suuqiye.com`, App Store `id6826058616`.
- Check with `2_CHECK_STATUS.sql`. Both rows exist and show `enabled = false`.

## Every release

**Step 1 — Ship the new version to both stores.**
Build, submit, and wait. Do not go on until **both** are true:
- App Store Connect shows the version as **Ready for Distribution**.
- Google Play shows it as **live / available** (not "in review", not just a testing track).

Why: if you force a version people cannot download yet, they are stuck on the update screen with nothing to install.

**Step 2 — Check the current state.**
Supabase dashboard → SQL Editor → paste `2_CHECK_STATUS.sql` → Run.

**Step 3 — Force the update.**
Open `1_FORCE_UPDATE.sql`. Change only:
```
target_version   := '1.2.0';                  -- the new version number
target_platforms := array['ios','android'];   -- or just one
```
Paste the whole file into the SQL Editor → Run. The last table must show `enabled = true` and your version.

**Step 4 — Test.**
Open the app on a phone with an older version. It must show the "Update required" screen, and **Update now** must open the right store page.
Something wrong? Run `3_EMERGENCY_TURN_OFF.sql`.

## Good to know
- Only people **below** the number you set are blocked. Anyone already on it, or newer, is untouched.
- It only works for builds that contain the update screen (anything built after 2026-10-23). Older builds ignore it.
- Do not run `3_EMERGENCY_TURN_OFF.sql` as a routine step. It switches enforcement off.
- Version must be three numbers like `1.2.0`. The app version in `app.json` should match.
- You can leave `enabled = true` between releases. Next time, just raise the version.
