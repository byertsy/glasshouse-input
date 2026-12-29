# Community release checklist

1. Complete independent review and resolve findings. Confirm the original source licence, retaining the separate Outfit SIL OFL notice.
2. Test the generic package on an actual TV and document the webOS and Glasshouse versions, cold/warm opening time, remote navigation and overlay behaviour.
3. Ask Rory whether the optional internal read-only catalogue route is acceptable, or request a stable read-only API for input names, logos, visibility and order. Remove/disable the adapter if required.
4. Bump and tag the reviewed version, create a public GitHub release with the generic IPK and SHA-256, and link its tagged source. Never publish personal fallback artwork.
5. Follow the current [official guide](https://github.com/rorygallagher2024/glasshouse/blob/main/docs/development/WRITING-ADDONS.md) to submit a PR to the [Glasshouse catalog](https://github.com/rorygallagher2024/glasshouse-catalog). Verify its current schema, requirements and checks. There is no catalog submission or final release yet.
