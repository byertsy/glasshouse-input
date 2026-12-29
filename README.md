# Compact Inputs for Glasshouse

**v1.0.4 — review candidate, not a verified community release.**

An independent webOS overlay add-on for [Glasshouse](https://github.com/rorygallagher2024/glasshouse), inspired by the original [input layout proposal](https://github.com/rorygallagher2024/glasshouse/issues/2918). It provides a minimalist black input picker with large centered logos, Outfit labels, an active-source indicator and optional HDMI labels. Layout, size, position, focus, input order, app shortcuts and inactivity timeouts are configurable in the Glasshouse dashboard.

It installs separately from Glasshouse: no core patch, watcher, background service, root runtime, external network requests or special add-on permissions. The original built-in input bar remains available.

## Performance and reliability

- The overlay draws the last validated layout immediately from local storage, before any HTTP response. On the first launch it draws generic input tiles.
- Settings, input availability, optional catalogue and previously configured shortcut discovery run concurrently. Current-source statistics are cosmetic and no longer block selection.
- Visible tile nodes and decoded images are retained when the live layout is unchanged; navigation updates only the previous and next focused tile. Only the current page is rendered.
- No loading text or artificial opening animation. The manifest requests webOS splash/spinner suppression.
- Cached tiles are presentation only: a selection waits for live settings, controls and target confirmation. A changed target or label requires another selection. Failed settings cannot authorize a switch. A generation guard ignores replies from a previous launch.
- Defaults: 6-second inactivity timeout, 3 seconds when focused on the current input, 0 disables inactivity dismissal. An independent 8-second startup watchdog prevents an indefinitely unresponsive overlay. A deliberate queued selection pauses the idle timer while validation proceeds.

Cold-launch latency is ultimately controlled by webOS. This add-on is not preloaded, does not request background privileges, and cannot guarantee the built-in bar's opening speed. Actual TV measurements are still needed.

## Build and test

Python 3 and Node.js are sufficient for the main build and tests. Runtime is dependency-free ES5.

```sh
python3 build.py --output dist/community
node tests/model.test.js
node tests/runtime.test.js
python3 tests/package.test.py
```

The build creates an IPK and SHA256.txt in the output directory. The generic build contains only original generic icons and the bundled Outfit font (SIL OFL). It does not include personal artwork or settings. The same source can be built with LG's `ares-package app` (default port 8080).

Optional browser integration test: install Playwright and Chromium in your development environment, then run `node tests/browser.test.js` (or set CHROMIUM_PATH). This test uses a local mock API, not a TV.

For a different Glasshouse dashboard port use `--port 8081`. To add private, name-matched fallback PNGs, create a **local** JSON object mapping display names to PNG paths relative to that JSON file, and run `python3 build.py --logos local-logos.json --output dist/private`. Do not commit or distribute artwork you do not own. The generic community build never includes these logos.

## Try it on a TV

Read the [official add-on guide](https://github.com/rorygallagher2024/glasshouse/blob/main/docs/development/WRITING-ADDONS.md) first. This requires Glasshouse with add-on API level 1 and a rooted TV with working SSH for installation. No installation happens by building the package.

In Windows PowerShell, run the included installer with your TV's actual IPv4 address, replacing TV_IP:

```powershell
python build.py --output dist/community
powershell -NoProfile -ExecutionPolicy Bypass -File .\Install-Compact-Inputs.ps1 -TvIp TV_IP
```

The script validates the local IPK checksum, uploads a temporary file, calls Glasshouse's add-on installer and deletes the temporary file. It does not change key mappings, install Glasshouse updates, reboot or modify the original input-bar patch.

Alternatively, use the official installation command:

```sh
scp dist/community/com.tvweb.addon.compact-inputs_1.0.4_all.ipk root@TV_IP:/tmp/
ssh root@TV_IP /var/lib/tvweb/tvwebctl install-addon /tmp/com.tvweb.addon.compact-inputs_1.0.4_all.ipk
```

In Glasshouse dashboard → Apps → Your add-ons → Compact Inputs, test Open first. Then map the Input button (Remote tab) to Open Compact Inputs. Test Back, HDMI switching, pointer and arrows, OK, repeated opens, current-input indicator and inactivity timeout. Compare opening speed after cold and repeated launches. On webOS 11 certain remote buttons can only open the default action, so configure the desired default layout in settings.

If you have an old custom patch, leave its backup intact until the separate add-on is tested. Retire it using its matching restore procedure, not by deleting unknown files. To roll back this add-on, restore the Input button mapping to the built-in bar and remove Compact Inputs in Your add-ons.

## Settings

- Automatic, single row or grid layout, 2–8 maximum columns; long lists paginate rather than shrink indefinitely.
- Small/medium/large tiles, top/centre/bottom placement, edge offset, solid black or translucent black, outline, active dot and optional port labels.
- Initial focus: current input, first tile or last selected; optional navigation wrapping.
- Input order: comma-separated physical ports (e.g. `1,2,3,4,live`); blank follows discovered inputs. Per-port names can be overridden.
- Shortcuts: semicolon-separated `label|app.id` entries, only for known installed apps. The add-on cannot launch itself as a shortcut.
- Experimental catalogue sync: read existing Glasshouse names, icons, order and hidden/unused flags. When disabled or unavailable, generic physical HDMI ports and optional Live TV remain available with manual names and ordering.

## API and compatibility

The app uses API level 1: GET /api/inputs, /api/stats, /api/addons/settings, /api/apps, POST /api/control. Controls must be enabled. Input writes are limited to physical HDMI 1–4 and Live TV; app launches are limited to known app IDs. No arbitrary shell commands, external URLs or credentials.

**Experimental dependency:** /api/home/catalogue and its local icon paths are internal, read-only Glasshouse endpoints, not part of the stable add-on API. Catalogue sync is enabled by default to preserve existing custom logos. It can be disabled; fallback uses generic tiles and manual names. We should ask the maintainer whether this integration is acceptable before community submission. No undocumented writes or permission bypasses are used.

HDMI-CEC devices sharing one physical HDMI port cannot be individually selected using API level 1. The add-on represents one source per physical port. Current-source detection depends on the statistics supplied by Glasshouse; some TVs may report the overlay as foreground. Older webOS compatibility is unverified.

## Review status

The previous 1.0.3 build was tried on an LG C4; 1.0.4 is an uninstalled review candidate. Unit/model tests, mocked runtime tests, package validation and byte-for-byte reproducible build checks passed. Browser integration was attempted, but the environment lacks a working Chromium binary. No real TV performance, release or catalog acceptance is claimed.

See [REVIEW.md](REVIEW.md) for the second-review agenda and [COMMUNITY.md](COMMUNITY.md) for release steps. The original source licence is pending author confirmation; the bundled Outfit font remains under its included SIL Open Font License. Do not treat this review repository as a final licensed community distribution until that decision is made.
