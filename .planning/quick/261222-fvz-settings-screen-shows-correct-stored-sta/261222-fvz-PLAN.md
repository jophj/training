---
quick_id: 261222-fvz
status: planned
---

# Settings screen shows correct stored state on first paint

- Cause: every Settings section starts its own async read on mount and paints a default first, so the Keep screen on switch slides from on to off and the other values change from blank, 0 or Unknown.
- Read all Settings values in one live store that the app keeps subscribed, and render the sections only from loaded values. A cold open of `#/settings` shows the header until the values are read, never a default.
- After saving the bodyweight, keep the typed value until the stored one arrives.
- Verify frame by frame in Chrome against the production build, add unit tests, run the repository checks and the e2e suite.
