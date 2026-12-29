# Independent review checklist — v1.0.4

Please review this repository as a second pair of eyes before publishing to the Glasshouse Community catalog. Aim for a very fast, stable input switcher on a rooted LG C4 and preserve ES5 compatibility. Do not change the TV or publish a release during review.

## Highest priority

- Review lifecycle, XHR cancellation and generation checks, visibility, input validation and the queued-selection path. No control write may be fired from stale cached data or after closing.
- Check the parallel discovery logic: cosmetic stats must not block a switch; optional app/catalogue reads must resolve or time out; controls must fail closed if settings are unavailable.
- Investigate potential focus flicker, repeated remote events, navigation across partial pages, 3/6-second idle timers, and timeouts during slow or failed network responses.
- Assess how to reduce first-paint or webOS launch overhead without background privileges, patching core files, or misusing the sourceChanges permission. If webOS is the bottleneck, state that plainly.
- Check the experimental read-only catalogue integration against current Glasshouse documentation and recommend a stable alternative, if available. Do not add undocumented writes.
- Check local-only URL handling, safe text rendering, allowlisted actions and app IDs, package contents and user privacy.
- Check whether the tests faithfully simulate asynchronous API responses. Add regressions when making changes.

## Reproduction

Run the build and tests documented in README. The browser test needs a working local Chromium/Playwright installation. For TV validation, measure button press to visible tiles and button press to responsive selection separately, in a cold launch and at least 10 repeat opens. Compare with the native input bar and v1.0.3 under the same TV/Glasshouse version. Test unplugged HDMI, custom names, missing catalogue, missing logos, no apps, disabled controls, repeated Back and both timeouts.

## Scope

No credentials, private logo assets or device addresses belong in this repository. No automatic TV modification, update, reboot, external network calls from the add-on, or submission to Rory until the owner has reviewed and approved.
