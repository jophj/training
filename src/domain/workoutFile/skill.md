---
name: training-workouts
description: Writes a workouts file (JSON) that the Training weight-training log app imports. Use it when the user wants to create, copy or convert a workout plan, split or routine for Training, for example from another app, a screenshot or a description.
---

# Training workouts file

Training is a weight-training log app. It stores saved workouts: a name, a session label and an ordered list of exercises. This skill writes a workouts file that the app imports as saved workouts.

## Steps

1. Get the plan. When the days and their exercises are missing, ask for them, in order.
2. Make one workout per training day. Workouts are single-day. Keep the day names and the exercise order of the source.
3. For each exercise, use a name from "Exercise names" below exactly when it is the same movement with the same equipment. Otherwise keep a short plain name and set muscle and equipment from "Allowed values". The app then creates it as a custom exercise.
4. Write the file as described in "Output".

## File format

The file is one JSON object with these keys:

- `format`: the text `training-workouts`.
- `version`: the number `1`.
- `workouts`: a list of 1 to 100 workouts.

Each workout has:

- `name`: required. Up to 40 characters; a longer name is cut.
- `label`: optional. Sessions with the same label are compared for volume. When it is left out, the name is used.
- `exercises`: a list of 1 to 50 exercises, in training order. Do not list an exercise twice in one workout; the app keeps the first.

Each exercise has:

- `name`: required. Up to 60 characters.
- `muscle`: required. One of the muscle values under "Allowed values".
- `equipment`: optional. One of the equipment values under "Allowed values". When it is left out, the app uses `other`.

Unknown keys are ignored. The app uses kg only.

## Not in the file

Sets, reps, weights, rest times, RIR, RPE, tempo and notes are not part of the file. The app logs those in the gym and only stores which exercises a workout has, in order. When the source plan had any of these, tell the user in one line that they were left out.

## Output

When you can create files, write a file named `training-workouts.json`. Otherwise give one fenced `json` code block that holds only the file, and tell the user to save it with a .json extension.

Then tell the user how to import it: open Training, go to the Workouts tab, find the Workout files card and tap Import workouts. Import only adds workouts and never changes existing ones. If a file is rejected, the app shows the JSON path of the first error.

## Example

```json
{
  "format": "training-workouts",
  "version": 1,
  "workouts": [
    {
      "name": "Push",
      "label": "Push",
      "exercises": [
        { "name": "Barbell Bench Press", "muscle": "chest", "equipment": "barbell" },
        { "name": "Barbell Incline Bench Press", "muscle": "chest", "equipment": "barbell" },
        { "name": "Barbell Overhead Press", "muscle": "shoulders", "equipment": "barbell" },
        { "name": "Triceps Pushdown", "muscle": "triceps", "equipment": "cable" },
        { "name": "Overhead Cable Triceps Extension", "muscle": "triceps", "equipment": "cable" }
      ]
    },
    {
      "name": "Pull",
      "label": "Pull",
      "exercises": [
        { "name": "Barbell Row", "muscle": "middle back", "equipment": "barbell" },
        { "name": "Lat Pulldown", "muscle": "lats", "equipment": "cable" },
        { "name": "Face Pull", "muscle": "shoulders", "equipment": "cable" },
        { "name": "Barbell Curl", "muscle": "biceps", "equipment": "barbell" }
      ]
    },
    {
      "name": "Legs",
      "exercises": [
        { "name": "Barbell Full Squat", "muscle": "quadriceps", "equipment": "barbell" },
        { "name": "Romanian Deadlift", "muscle": "hamstrings", "equipment": "barbell" },
        { "name": "Leg Press", "muscle": "quadriceps", "equipment": "machine" },
        { "name": "Seated Leg Curl", "muscle": "hamstrings", "equipment": "machine" }
      ]
    }
  ]
}
```

The allowed values and the exercise names follow.
