# Notices Hide By Themselves Implementation Plan

**Goal:** `info` banners disappear after 5 seconds.
**Spec:** `docs/superpowers/specs/2026-12-20-banner-autohide-design.md`

### Task 1
**Files:** Modify `js/ui/app.js` (`banner`, the `PICK_AGAIN` call), `README.md`
**Interface:** `app.banner(text, kind = 'info', { sticky = false } = {}) -> element`

- [ ] Browser check first (expect FAIL: the info banner is still there after 5 s).
- [ ] Add the 5000 ms timer for non-sticky `info`, restarted on a repeat; pass `sticky: true` for `PICK_AGAIN`.
- [ ] README line under the Refresh description.
- [ ] Browser check again (info gone; warn, error, sticky stay; repeat restarts), `node tests/run-node.js` passes.
- [ ] Commit `feat(lg): notices hide after 5 seconds`.
