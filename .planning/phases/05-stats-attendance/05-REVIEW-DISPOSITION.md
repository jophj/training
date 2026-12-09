---
phase: 05
review: 05-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: open
    title: "Bodyweight is still plumbed as a dated entry list"
  - id: WR-02
    severity: warning
    disposition: open
    title: "Session link is escaped with encodeURIComponent but read back unescaped"
  - id: IN-01
    severity: info
    disposition: open
    title: "Per-session mean RIR formula is duplicated, and the shared helper is not the one the card uses"
  - id: IN-02
    severity: info
    disposition: open
    title: "Keyed saveSetting API with a single key, and a duplicated default"
  - id: IN-03
    severity: info
    disposition: open
    title: "The exercise-history loader and the Stats loader disagree on which sessions are valid"
  - id: IN-04
    severity: info
    disposition: open
    title: "Visible button text is not part of the accessible name"
  - id: IN-05
    severity: info
    disposition: open
    title: "A vertical scroll that starts on the weekly bars selects a week and leaves it selected"
  - id: IN-06
    severity: info
    disposition: open
    title: "Header comment contradicts the copy it sits above"
  - id: IN-07
    severity: info
    disposition: open
    title: "Test-only issues in the settings and card tests"
  - id: IN-08
    severity: info
    disposition: open
    title: "Fragile or redundant waits and patterns in the e2e fixtures and the exercise-page test"
  - id: IN-09
    severity: info
    disposition: open
    title: "Same regex written twice in backButton.ts"
---
