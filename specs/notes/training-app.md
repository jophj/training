# Training app

## 2026-11-26 · Rotating selectors for reps and weight
For a gym-friendly UX: set reps and weight with a rotating selector instead of typing (I'm not sure what this element is called).

- It starts from a default, and you adjust it with your thumb.
- The default reps and weight come from either sensible defaults or the last time you did the same exercise.

## 2026-11-26 · Use Jellybeam as native Android reference
I want the app to be both a web app and a native Android app. The idea is to use the open-source app Jellybeam as a reference and copy the technology it uses for its native app. It's probably a good source.

https://github.com/packetinspector/jellybeam

## 2026-11-26 · Exercise autocomplete and improvised workouts
For a UX optimized for someone using the app while working out: when I start an exercise, I type its name and the app checks an exercise database, so I select it from an autocomplete.

- This also means the user isn't forced to create an exercise plan beforehand. I hate that.
- As a user, I should be able to improvise a workout without following a plan.

## 2026-11-26 · Simple plans as single-day workouts
I also think the app should support defining plans, but they should be simple.

- I don't want a plan to have workout A for day A, day B, day C and so on.
- I'd rather let the user define single workouts for a single day.
- When working out, I either select one of the predefined workouts or just improvise.

## 2026-11-26 · Edit a predefined workout while doing it
If I select a predefined workout, I should still be able to change an exercise using the exercise-name autocomplete, remove an exercise, and so on. It should be very, very simple.

## 2026-12-03 · Last session volume summary
I want the app to display a summary of the last session, specifically the volume summary.

- Use case: during a workout, I want to hit at least the same volume as last time, for the same session.
- The last session's volume needs to be displayed.
- Maybe a bar that fills up to match or surpass the previous session's volume.

## 2026-12-03 · Show last time per exercise
For each exercise, I want to see what I did the last time I did it.

- Example: for bench press, show the weight and the effort (reps in reserve) I achieved last time, the sets, and so on.

## 2026-12-03 · Reps in reserve input per set
For every set, I want to be able to input the reps in reserve.

- This replaces RPE (rate of perceived exertion): since it's weight training, it's really reps in reserve, so let's call it that.
- Use 0.5 intervals.
- 0 means I went to failure.
- 0.5 means I had a little bit more juice, maybe not enough to complete a proper rep, but enough to do something.
- 1 means I could have done another rep.

## 2026-12-03 · No motivational content
I don't want motivational bullshit. The app is about tracking, telling me what I'm supposed to do, and stats.

## 2026-12-03 · Stats section
I want a stats section. The stats should be useful for technical analysis, and also include trackers relevant for tracking attendance.

- Technical: volume, estimated 1 rep max, and the history of the volume and so on.
- Attendance: trackers relevant to attendance.
