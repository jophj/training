---
quick_id: 261213-mo8
status: complete
---

# Weight picker swipe momentum

The weight and added-weight wheels in the Log Set and Edit Set sheets now use native scroll momentum. The wheel passes intermediate values during a fast swipe and snaps to a 0.25 kg increment when it settles.

- The Chromium mobile-emulation regression passed three consecutive runs. The short drag selected 10.25 kg from 10 kg, and the fast swipes moved 4.25 kg in each direction. Logging during the swipe saved the value where the wheel settled.
- The wheel, session, and history browser suites passed all 11 tests. Lint and type checking passed, and the unit suite passed 1,930 tests with one skipped.
- Gesture verification used mobile Chromium emulation. Physical-device behavior remains unverified.
