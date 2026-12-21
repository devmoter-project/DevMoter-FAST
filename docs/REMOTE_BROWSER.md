# Remote browser

The remote browser is no longer part of DevMoter FAST. On 2026-12-20 it moved to the separate product [DevMoter-Browser](https://github.com/devmoter-project/DevMoter-Browser).

- `/api/browser*`, `/api/advanced/browser*` and `/internal/browser-agent*` answer `410 Gone`.
- The Browser tab in the ☰ menu, the Browser automation panel and the `devmoter browser-mcp` command were removed.
- The Host Protocol reports `browser` as `unavailable` with `moved_to_standalone_browser_product`.

The scope of the move is recorded in [fast-split-20261220.md](./fast-split-20261220.md).
