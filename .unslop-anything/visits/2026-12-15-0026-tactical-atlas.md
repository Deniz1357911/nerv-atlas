# Dr. Unslopovich's diagnosis (Treatment Visit)

Verdict: The tactical portals looked like a purple-neon prototype that leaked enemy units in `/api/data`, broke keyboard/form access, and re-created map markers and feed images every second.
Stack: Node.js + Express + Leaflet + vanilla HTML/CSS/JS (web) + Tailwind CDN (`dozdemir2.html`)
Reviewed: `public/index.html`, `public/nerv.html`, `public/seele.html`, `public/admin_map.html`, `public/archive.html`, `public/dozdemir.html`, `public/dozdemir2.html`, and `server.js` — code only (static review + detector + API integration test; no live browser screenshots or performance profiling).

## Before -> After Score

- Before: `12/24 Admitted` — Task path `3` · Truth `2` · Native fit `~2` · States `~1` · Access `~1` · Specificity `3`
- After: `21/24 Discharged` — Task path `4` · Truth `4` · Native fit `~4` · States `~3` · Access `~3` · Specificity `3`

Task path 3 -> 4
Truth 2 -> 4
Native fit ~2 -> ~4
States and input ~1 -> ~3
Access ~1 -> ~3
Specificity 3 -> 3

Performance: Not profiled. Static leads fixed: replaced 1-second full marker/feed DOM teardown in `nerv.html` / `seele.html` and 100ms full list/map re-renders in `admin_map.html` with in-place marker updates and JSON-signature diffing.

## Direction (Applied)

- **Product.** Tactical operations atlas and live status dashboard for NERV, SEELE, and game admin.
- **Use.** Desktop and phone command screens refreshed in live sessions.
- **Character.** Matte, high-contrast, restrained tactical terminal.
- **The bright spot.** The Leaflet tactical map and role-colored unit/base markers (`#00e676` NERV, `#f5b800` SEELE, `#ff3b5c` Angel/Alert, `#38bdf8` AA Defense).
- **Signature.** Single top-bordered dark console frame with tabular monospace telemetry (`font-variant-numeric: tabular-nums`) and inline connection pill.

## What Changed

### Backend (`server.js`)
- Enabled `createTableIfMissing: true` on `connectPgSimple` for fresh PostgreSQL deployments.
- Enforced server-side OPSEC filtering in `publicDataForRole(data, role)` so `nerv` and `seele` roles only receive their own faction's units/defenses plus `isPublic: true` entries.
- Lowered `loginLimiter` from `3000` to `50` with `skipSuccessfulRequests: true`.
- Included `/archive.html` in `trackedPages` and switched IP extraction to `req.ip`.
- Added `GET /api/session` and `POST /api/logout`.

### Shared Frontend (`public/styles/tactical.css`, `public/scripts/common.js`)
- Created `tactical.css` replacing `#8a2be2` violet accents, purple/colored glow shadows, `transition: all`, `outline: none`, and `font-weight: 900` with dark matte semantic tokens, `:focus-visible` outlines, 375px–1920px responsive grids, `16px` mobile inputs, and `prefers-reduced-motion: reduce` support.
- Created `common.js` with XSS helpers, session auto-resume/logout helpers, native `<dialog>` lightbox controls, and timed Undo toasts (`showToast`).

### Core Portals (`index.html`, `nerv.html`, `seele.html`, `admin_map.html`, `archive.html`)
- Added responsive `<meta name="viewport">`, semantic `<form>` + `<label>` bindings for every input/select/textarea, inline `#login-error` alerts, auto-resume via `/api/session`, `#connection-status` indicator, and `Çıkış` (`handleLogout()`).
- Replaced clickable `<div>`/`<img>` lightboxes with native `<dialog>` + `<button type="button" class="update-img-btn">`.
- Fixed 1-second popup/DOM thrashing in `nerv.html` and `seele.html` via in-place Leaflet marker/popup updates and signature diffing; fixed `401` session expiration handling and `renderCraters` radius/escaping.
- Fixed `[SEELE]` hardcoded unit popup label in `seele.html` and broken `var(--seele)` border reference.
- Fixed `admin_map.html` base `dragend` sync, `activeMode === 'none'` click guard, `needsSync` dirty flag so unit movement/N2 craters/shootdowns sync reliably, `NaN` stat guards, `FileReader` error handling, timed Undo on deletes, and added a collapsible `<details>` viewer for `access_logs`.
- Fixed `archive.html` missing MIME extensions on image export, error retry UI, and unified duplicate feed rendering into `renderFeedHtml()`.

### Arcade Pages (`dozdemir.html`, `dozdemir2.html`)
- `dozdemir.html`: Added viewport meta, responsive canvas/wrap, `:focus-visible`, named transitions, keyboard `preventDefault`, ball/paddle/wall clamping, removed startup `prompt()`, removed emojis from music button.
- `dozdemir2.html`: Fixed `.forEach()` + `.splice()` index-skipping bugs with backwards loops, `Number()` highscore parse, `KeyP` repeat guard, `touchcancel` handlers, removed colored glows, `transition-all`, and tracked-caps button spacing, added `:focus-visible` rings.

## Self-Check

1. **Cover the logo.** Retained NERV/SEELE faction colors, MAGI telemetry, and tactical map layout rather than generic SaaS cards.
2. **The neighbor test.** Tailored to dual-faction tabletop/crisis operations (MAGI metrics, 22-layer armor, N2 craters, AA visibility toggles, Angel proximity alerts).
3. **Count the containers.** Flattened nested `.card` wrapper around the admin map and replaced inline colored boxes with unified surface tokens.
4. **Count the colors.** Color is tied to role/state: green (NERV/online), amber (SEELE/edit), red (Angel/crater/destructive), sky blue (AA defense), orange (civil flight).
5. **Find the dots.** Removed decorative `🔴` / `📷` / `🚨` / `🔇` / `🔊` emojis; replaced with text tags (`[HAVARİ]`, `[GÖRSEL]`, `UYARI:`).
6. **Find the task.** Login forms, map modes, unit creation, and cabinet updates keep the same IDs and keyboard-accessible controls.
7. **Detector & wiring check.**
   - `detect.js public --platform web --json`: exit code `0`, `0` findings across `9` files.
   - `record.js --check`: `11/11` links, `2/2` fields, `46/47` handlers, `100/100` ids, `7/7` files. Only `onclick openLightbox (1 of 4)` changed in count because `public/archive.html` unified duplicated NERV/SEELE feed loops into `renderFeedHtml()`.
8. **Fresh look sub-agent.** Not run (no browser screenshots available to review visually).
9. **Not checked.** Live browser visual inspection at 375/768/1280/1920px and 200% zoom, live Leaflet map tile rendering, PostgreSQL runtime integration, and performance profiling.

## Rewritten

- `public/nerv.html:68` `"🚨 UYARI: HAVARİ ÜSSÜNÜZE ÇOK YAKLAŞTI! 🚨"` -> `"UYARI: HAVARİ ÜSSÜNÜZE ÇOK YAKLAŞTI"` (`emoji-icon`)
- `public/seele.html:68` `"🚨 UYARI: HAVARİ ÜSSÜNÜZE ÇOK YAKLAŞTI! 🚨"` -> `"UYARI: HAVARİ ÜSSÜNÜZE ÇOK YAKLAŞTI"` (`emoji-icon`)
- `public/nerv.html:235` `"Güncel update yok."` -> `"Güncel bildirim yok."` (`copy-polish`)
- `public/seele.html:226` `"Güncel update yok."` -> `"Güncel bildirim yok."` (`copy-polish`)
- `public/admin_map.html:532` `"(📷)"` -> `"[GÖRSEL]"` (`emoji-icon`)
- `public/admin_map.html:599` `"🔴 ${escapeHtml(angel.name)}"` -> `"[HAVARİ] ${escapeHtml(angel.name)}"` (`emoji-icon`)
- `public/dozdemir.html:146,181,187` `"Müzik: Kapalı 🔇"` / `"Müzik: Açık 🔊"` -> `"Müzik: Kapalı"` / `"Müzik: Açık"` (`emoji-icon`)

## Not Checked

- Live browser screenshots across 375, 768, 1280, and 1920px widths, light/dark emulation, and 200% zoom (no running browser inspection performed).
- Fresh-look sub-agent screenshot review.
- PostgreSQL storage (`DATABASE_URL`) runtime path (tested with local `data.json` storage only).
- Performance profiling (`Performance: Not profiled.`).
