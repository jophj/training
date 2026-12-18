---
type: quick
status: complete
---

# Edit custom exercises

Custom exercise results in both search sections now have an Edit button. The prefilled form saves the name, equipment, primary muscle and load type to the existing exercise record. Renaming refreshes the search so the corrected result is visible. Back discards the draft, and name conflicts keep the editor open.

The update preserves the exercise ID and its saved-workout and history links. Changing the load type affects how existing and future sets are interpreted, consistent with the existing load type control.

- Feature commit `692c068`
- `npm run check` passed with 1,939 tests
- Mobile Chromium verified creating, editing, saving and reselecting a custom exercise in the live session flow
