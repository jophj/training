# Phase 3: Volume to Beat & Rest Timer - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-05
**Phase:** 03-volume-to-beat-rest-timer
**Areas discussed:** Native rest alert and permissions, Keep-awake, Volume and e1RM semantics, Bodyweight, Rest timer behaviour, Live screen display

**How this was run:** smart discuss in an unattended overnight run. The user was asleep and had asked for the build to go ahead "using your own assumptions", so no question was put to anyone.
- **Hard-to-reverse questions** (new dependency, Android manifest, data rules that history depends on): Claude took the ✅ Recommended answer.
- **Product questions:** Claude chose, favouring in this order the user's notes, the design prototypes, prior-phase decisions and research, then convention.
- **Reversible technical questions:** decided autonomously, listed at the end.

Every chosen option below is marked "chosen autonomously — user asleep".

---

## Native rest alert and permissions

### Q1 (hard to reverse, new native dependency): How does the rest-end alert reach a locked Android phone?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: @capacitor/local-notifications 9.0.0 | First-party Ionic plugin, exact pin, proven on the user's phone in the 01-11 spike; installed after a blocking-human legitimacy check | ✓ chosen autonomously — user asleep |
| Own native plugin | AlarmManager plus a notification channel in a custom Capacitor plugin, like the existing BackupFolder plugin; no dependency, but a receiver, boot restore and permission code to maintain | |
| In-app alert only | No native alert; does not meet LOG-06 on a locked phone | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.
**Notes:** Reversibility costly. The plugin is native code in the signed APK, so swapping it means a new APK and a new locked-screen test on the phone.

### Q2 (hard to reverse, Android manifest): Which exact-alarm permission?

| Option | Description | Selected |
|--------|-------------|----------|
| SCHEDULE_EXACT_ALARM only | Proven in the spike. The user must allow "Alarms & reminders" once; it is denied by default on fresh installs targeting API 33 and later. The user or the system can revoke it, which restarts the app and deletes scheduled exact alarms | |
| ✅ Recommended: USE_EXACT_ALARM, plus SCHEDULE_EXACT_ALARM up to API 32 | Granted at install on Android 13 and later and not revocable by the user; Google Play policy does not apply to a sideloaded APK; research recommends declaring both. The spike's settings route stays as a fallback | ✓ chosen autonomously — user asleep |
| No exact-alarm permission | Inexact alarms; on Android 12 and later they can arrive up to an hour late, which is useless for a 2-minute rest | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.
**Notes:** Reversibility costly. Permissions are part of the signed manifest. Not yet tested on the phone: the 01-11 spike used SCHEDULE_EXACT_ALARM. Sources: Android "Schedule alarms" guide, Capacitor Local Notifications page, research ARCHITECTURE.md and PITFALLS.md Pitfall 6.

### Q3 (product): When and how is notification permission requested?

| Option | Description | Selected |
|--------|-------------|----------|
| System dialog right after the first logged set | Direct, but a modal while the user is mid-workout | |
| Ask at the first session start | Easy to accept, but before any timer exists, so the reason is abstract | |
| One-line offer on the rest bar the first time a timer runs | Turn on opens the system dialog; it can be dismissed and does not come back; Settings keeps the control | ✓ chosen autonomously — user asleep |
| Settings only | Never interrupts, but easy to miss | |

**User's choice:** none (user asleep). Claude chose the rest-bar offer.
**Notes:** Matches research: ask in context at the first timer start and explain why, once.

### Q4 (product): What happens when notifications are denied?

| Option | Description | Selected |
|--------|-------------|----------|
| Offer again at every session start | Persistent, but nags | |
| In-app timer only; neutral status and an action in Settings, no repeated prompts | The timer still counts down and vibrates when the app is open | ✓ chosen autonomously — user asleep |
| Silent; no status anywhere | Simplest, but the user cannot tell why no alert arrives | |

**User's choice:** none (user asleep). Claude chose the in-app timer with a status in Settings.

### Q5 (product): What happens if the phone reports exact alarms as unavailable?

| Option | Description | Selected |
|--------|-------------|----------|
| No alert until exact alarms are allowed | Strict, but no alert at all in the meantime | |
| Schedule anyway (inexact); a one-time rest-bar note and Settings say alerts may arrive late, with a button to Android's alarm setting | Something always arrives; the user can fix it | ✓ chosen autonomously — user asleep |
| Settings line only | Quiet, but easy to miss | |

**User's choice:** none (user asleep). Claude chose to schedule anyway, with a note and a fix button.

### Q6 (product): How does the rest-end notification look and sound?

| Option | Description | Selected |
|--------|-------------|----------|
| Channel with the default notification sound | Hard to miss, but plays through headphones and in a quiet gym | |
| Heads-up notification that vibrates without sound; also the only alert while the app is open; no Do Not Disturb bypass; tap opens the session | Felt in a pocket; the user can add a sound in Android channel settings | ✓ chosen autonomously — user asleep |
| Cancel the alert while the app is open, vibrate in-app, reschedule when the app goes to the background | No banner over the app (PITFALLS.md), but relies on JavaScript running at the moment the app goes to the background | |

**User's choice:** none (user asleep). Claude chose a silent vibrating heads-up notification.
**Notes:** LOG-06 asks for a notification and vibration; it does not mention sound. The channel id is versioned, so this choice can change later.

---

## Keep-awake

### Q7 (hard to reverse, new native dependency): How does the Android app keep the screen on?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: @capacitor-community/keep-awake 8.0.1, with the Screen Wake Lock API on web and as a fallback | Proven on Capacitor 9 on the user's phone in 01-11 (82 s held against a 60 s timeout); community plugin, peer core >=8; installed after the blocking-human check | ✓ chosen autonomously — user asleep |
| Screen Wake Lock API only | No dependency. MDN data lists Android WebView support from 84, carried over from Chrome Android, but it is untested in the Capacitor WebView, and the lock is released whenever the page is hidden | |
| Own minimal native plugin | About 20 lines of Java setting FLAG_KEEP_SCREEN_ON, like the BackupFolder plugin; no supply-chain gate, more native code to maintain | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.
**Notes:** Reversibility costly: a native plugin in the APK. Not yet tested: long sessions, backgrounding, and use while unplugged.

### Q8 (product): When is the screen kept on, what is the default, and where is it turned off?

| Option | Description | Selected |
|--------|-------------|----------|
| Only while /session is shown | Narrow scope | |
| On by default whenever a session is active and the app is in the foreground; toggle in Settings and in the session overflow menu | Settings cannot be reached from /session, so the menu toggle lets the user turn it off mid-session | ✓ chosen autonomously — user asleep |
| Off by default, opt-in | Saves battery but does not match SESS-11's "stays awake" | |

**User's choice:** none (user asleep). Claude chose on by default with two toggles.

---

## Volume and e1RM semantics

### Q9 (hard to reverse, data rules): Which session is the volume baseline?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: newest finished session with the same labelKey that has at least one non-warm-up set | Literal SESS-05, skipping a warm-up-only session that would give a zero baseline | ✓ chosen autonomously — user asleep |
| Strictly the newest finished session | Can give a zero baseline | |
| Best or median of the last N sessions of the label | Smooths out outliers, but is not what SESS-05 or the user's note describes | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.
**Notes:** Reversibility costly. Phase 4 reuses the rule for the start screen and history.

### Q10 (hard to reverse, data rules): Which session is "last time" for an exercise?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: newest finished session containing the exercise, under any label | Same source as the LOG-02 prefill (02-06 lastTimeSets); the user's note says "the last time I did it" | ✓ chosen autonomously — user asleep |
| Newest session with the same label containing the exercise | Adds up to the label baseline, but disagrees with the prefill and the note | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q11 (hard to reverse, data rules): What is the volume formula?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: load × reps over non-warm-up sets (normal and drop) in centikg; bodyweight exercises use bodyweight + added kg | Follows LOG-03 and EXER-04 directly | ✓ chosen autonomously — user asleep |
| Also leave out drop sets | Not supported by any requirement | |
| Include warm-ups | Contradicts LOG-03 | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q12 (hard to reverse, data rules): e1RM, the top set and bodyweight load

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: Epley on reps + RIR (STAT-02 rules), effective load (bodyweight + added), top set = highest e1RM among eligible sets | Reproduces the prototype's 107.3 / 106.7 / +0.6 | ✓ chosen autonomously — user asleep |
| Top set = heaviest set, then its e1RM | Does not match the prototype's numbers | |
| e1RM of bodyweight exercises on added load only | Gives 0 for unloaded pull-ups | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.
**Notes:** Reversibility costly. Phase 5's e1RM per lift and trends reuse this function.

---

## Bodyweight

### Q13 (hard to reverse, one-way): Does marking an exercise as bodyweight apply to its past sets?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: yes; the load type belongs to the exercise and is applied when figures are read | No schema change; correcting a wrong load type also corrects history | ✓ chosen autonomously — user asleep |
| Store a copy of the load type on each set when it is logged | Keeps the load type each set was logged under, but needs Dexie version(2) and export formatVersion 2 now | |
| Store a copy on each session's exercise row | Same cost, coarser | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.
**Notes:** Reversibility one-way. The load type in force when each set was logged is never recorded.

### Q14 (hard to reverse, data rules): Which bodyweight does a session use?

| Option | Description | Selected |
|--------|-------------|----------|
| ✅ Recommended: latest entry with a local date on or before the session date; the earliest entry for sessions before the first one; 0 with a visible "not set" note when there are no entries | An entry made mid-session applies at once; nothing is ever silently 0 | ✓ chosen autonomously — user asleep |
| Entry with measuredAt on or before the session start | An entry made mid-session would not apply to the current session | |
| No fallback before the first entry | Early pull-up sessions count added load only, so later sessions compare against a baseline that is too low | |

**User's choice:** none (user asleep). Claude took the ✅ Recommended answer.

### Q15 (product): Where is an exercise marked as bodyweight?

| Option | Description | Selected |
|--------|-------------|----------|
| Toggle inside the Log-set sheet | Close at hand, but clutters the most time-critical screen | |
| Separate exercise settings screen | Clean, but no such screen exists before Phase 5 | |
| From the exercise's card in the live session, both ways (exact control left to the UI-SPEC); sets read "BW" / "BW+10" | Where the user notices the problem; rarely needed | ✓ chosen autonomously — user asleep |

**User's choice:** none (user asleep). Claude chose the card.

### Q16 (product): How is bodyweight entered?

| Option | Description | Selected |
|--------|-------------|----------|
| Settings section (numeric field, 0.1 kg; recent entries with delete) plus a shortcut on a bodyweight exercise's card; a second entry on the same day replaces the first; no reminders | Occasional entry, with the bodyweight in use always visible on the card | ✓ chosen autonomously — user asleep |
| Wheel picker | Thumb-friendly, but a 0.1 kg wheel is very long | |
| Prompt at every session start | Always current, but nags | |

**User's choice:** none (user asleep). Claude chose Settings plus the card shortcut.

---

## Rest timer behaviour

### Q17 (product): Default rest and how to adjust it

| Option | Description | Selected |
|--------|-------------|----------|
| 1:30 default, ±15 s buttons | FEATURES.md suggestion; more taps for big changes | |
| 2:00 default (Settings, 0:30 to 5:00), −30 s / +30 s and Skip on the running timer | `restSeconds` 120 is already the key in Phase 1 tests and in the ARCHITECTURE.md examples; fewer taps | ✓ chosen autonomously — user asleep |
| Rest per exercise, remembered from the last adjustment | Less adjusting later, but more state | |

**User's choice:** none (user asleep). Claude chose 2:00 with ±30 s.

### Q18 (product): Where does the timer live, and what does it show after zero?

| Option | Description | Selected |
|--------|-------------|----------|
| Countdown in the header meta line | Always at the top, but the controls are out of thumb reach | |
| Row inside the expanded card above "Log set N" | Close to logging, but disappears when another card is expanded | |
| Bar pinned to the bottom of /session; counts up past zero (+0:42); hides 10 minutes after rest ends | In the thumb zone, and survives card changes | ✓ chosen autonomously — user asleep |

**User's choice:** none (user asleep). Claude chose the bottom bar. The prototype has no timer.

### Q19 (product): Which sets start the timer, and what stops it?

| Option | Description | Selected |
|--------|-------------|----------|
| Every set, same length; only a new set, Skip, ±30 s, Finish or Discard change it | One rule; logging the next set cancels any pending alert | ✓ chosen autonomously — user asleep |
| No timer after warm-ups | Quieter during warm-ups, but no rest timing before the first working set | |
| Shorter fixed rest after warm-ups | FEATURES.md suggestion; can buzz during the next warm-up set | |

**User's choice:** none (user asleep). Claude chose every set.

---

## Live screen display

### Q20 (product): What does a missing baseline look like?

| Option | Description | Selected |
|--------|-------------|----------|
| Bar drawn against zero | Looks like a bar, but means nothing | |
| Current total with "No earlier {label} session to compare.", no bar or marker; exercises: "No earlier sets for this exercise." | A clear no-baseline state (SESS-05) | ✓ chosen autonomously — user asleep |
| Hide the volume card | Less clutter, but no clear state | |

**User's choice:** none (user asleep). Claude chose the explicit no-baseline text.

### Q21 (product): What does the bar show at or above last time?

| Option | Description | Selected |
|--------|-------------|----------|
| "{n} over" or "Matched" | Readable, but "Matched" leans towards praise | |
| "{n} to go" below; "+{n}" at or above; marker at about 87% of the track, as in the prototype; scale grows past the end | Neutral and consistent with the prototype's "+0.6" | ✓ chosen autonomously — user asleep |
| Fixed scale, fill capped at the marker | Simple, but hides how far over the user is | |

**User's choice:** none (user asleep). Claude chose "{n} to go" / "+{n}".

### Q22 (product): What does an exercise card show?

| Option | Description | Selected |
|--------|-------------|----------|
| Compact: lines only, no mini bar, no pending rows | Shorter cards | |
| Prototype layout: volume line with mini bar, top-set e1RM line, "Last: date · n sets", LAST column aligned by set number (warm-ups marked), pending rows, collapsed summary and done/last | Matches the design and FEATURES.md (extra rows when last time had more sets) | ✓ chosen autonomously — user asleep |
| Leave warm-ups out of the LAST column | Cleaner, but the rows no longer line up with the prefill by set number | |

**User's choice:** none (user asleep). Claude chose the prototype layout.

---

## Decided autonomously

[auto] [Native rest alert] — Q: "How does app code call the native notification and keep-awake plugins before they are installed?" → Selected: "registerPlugin('LocalNotifications') and registerPlugin('KeepAwake') adapters with local types, no npm import, rejections swallowed, web paths (haptics.ts pattern)" (reversible technical — decided autonomously: the adapters are the only call sites)

[auto] [Native rest alert] — Q: "Where does the package install happen?" → Selected: "One final non-autonomous plan with a blocking-human legitimacy checkpoint, exact pins, manifest permissions and cap sync (02-12 pattern)" (reversible technical — decided autonomously: only sets plan order)

[auto] [Native rest alert] — Q: "Which schedule options does the rest alert use?" → Selected: "at endsAt with allowWhileIdle: true" (reversible technical — decided autonomously: one option in one adapter)

[auto] [Native rest alert] — Q: "How is the pending alert identified?" → Selected: "One fixed notification id; cancel before every schedule" (reversible technical — decided autonomously: an adapter constant)

[auto] [Native rest alert] — Q: "How do Android channel settings stay changeable?" → Selected: "Versioned channel id, for example rest-timer-v1" (reversible technical — decided autonomously: the version suffix makes a channel change a one-line edit)

[auto] [Native rest alert] — Q: "What vibrates at rest end when no native alert is scheduled?" → Selected: "The in-app end state vibrates once through the haptics port; nothing extra when a native alert is scheduled" (reversible technical — decided autonomously: adapter logic)

[auto] [Native rest alert] — Q: "How does the web adapter alert?" → Selected: "Timeout to endsAt: vibrate if visible; service worker notification if hidden and already permitted; best effort" (reversible technical — decided autonomously: contained in the web adapter)

[auto] [Native rest alert] — Q: "When are permission and exact-alarm state read?" → Selected: "At start and on every App resume" (reversible technical — decided autonomously: one listener)

[auto] [Native rest alert] — Q: "What happens after a force-stop or reboot during a rest?" → Selected: "A future endsAt is scheduled again on boot and resume; a past one shows as time past rest" (reversible technical — decided autonomously: idempotent rescheduling)

[auto] [Rest timer] — Q: "How is the remaining time computed?" → Selected: "endsAt minus Date.now() on a once-a-second repaint and on visibilitychange/resume; never a decrementing counter" (reversible technical — decided autonomously: local to one hook)

[auto] [Rest timer] — Q: "When exactly does a rest start?" → Selected: "endsAt = set loggedAt + restSeconds, written after logSet succeeds" (reversible technical — decided autonomously: computed from stored values)

[auto] [Rest timer] — Q: "Where is the running timer stored?" → Selected: "Device-local meta row 'restTimer'; MetaKey union addition only; not exported" (reversible technical — decided autonomously: temporary state outside the export format)

[auto] [Settings] — Q: "Where are the new preferences stored?" → Selected: "Settings keys keepAwake (default true) and restSeconds (default 120) in the free-form exported settings record" (reversible technical — decided autonomously: renaming a key needs only a read fallback)

[auto] [Volume and e1RM] — Q: "Where does the math live and how is it rounded?" → Selected: "Pure centikg functions in src/domain with table tests; whole kg for volume (remainder rounded up, surplus rounded down), one decimal for e1RM" (reversible technical — decided autonomously: pure, tested functions)

[auto] [Volume and e1RM] — Q: "Are totals stored or computed?" → Selected: "Computed on every read through live queries; nothing cached" (reversible technical — decided autonomously: nothing to migrate)

[auto] [Volume and e1RM] — Q: "What if the label changes mid-session?" → Selected: "The baseline follows the current labelKey" (reversible technical — decided autonomously: the only consistent option, computed when read)

[auto] [Bodyweight] — Q: "How is an entry's date compared with the session date?" → Selected: "Local date of measuredAt in the session's frozen timezone; no new field" (reversible technical — decided autonomously: computed, not stored)

[auto] [Bodyweight] — Q: "How is the 'assisted' load type handled?" → Selected: "As external until EXER-05 (v2)" (reversible technical — decided autonomously: applied when read, and no UI creates it)

[auto] [Keep-awake] — Q: "How is keep-awake acquired and released?" → Selected: "One port: Wake Lock API, acquired again on visibilitychange, on web; native plugin with a Wake Lock fallback on Android; released on Finish, Discard, background and setting off" (reversible technical — decided autonomously: one module behind a port)

[auto] [Copy] — Q: "Where do the new strings live?" → Selected: "src/ui/copy modules checked by the copy guard, notification text included" (reversible technical — decided autonomously: moving strings is cheap)

[auto] [Backup] — Q: "Which backup triggers do the new edits use?" → Selected: "settings-change for bodyweight and settings, history-edit for a load-type change" (reversible technical — decided autonomously: existing reasons)

[auto] [Testing] — Q: "How is the phase tested?" → Selected: "Vitest math and timer tests with fake ports, component tests, a Playwright e2e on E2E_PORT, and a device checklist" (reversible technical — decided autonomously: choice of tests only)

## Claude's Discretion

The user was asleep (overnight autonomous run), so every product question above (Q3 to Q6, Q8 and Q15 to Q22) was chosen by Claude. The choices are recorded in CONTEXT.md under Claude's Discretion for the user to review in the morning:
- rest default and adjustment
- rest bar placement and behaviour after zero
- which sets start the timer
- notification permission offer
- denied and exact-alarm-unavailable behaviour
- notification presentation
- keep-awake scope and toggles
- where an exercise is marked as bodyweight
- bodyweight entry
- no-baseline states
- display at or above the baseline
- exercise card content

## Deferred Ideas

- Per-exercise rest durations
- A shorter or no rest after warm-ups
- An ongoing lock-screen countdown notification
- The countdown on Train's Active session card
- An in-app choice of alert sound
- A "4 of 6 exercises shared" comparable-volume caption
- A bodyweight trend chart (STAT-09, v2) and editing past bodyweight entries
- Assisted exercises (EXER-05, v2)
- The Train last-session summary and saved-workout last volume (SESS-04, Phase 4)
- e1RM per lift, its trend and the per-exercise history (Phase 5)
