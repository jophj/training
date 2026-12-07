import { Button, Stack, Text } from '@chakra-ui/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { type ChangeEvent, useRef, useState } from 'react';
import { requestBackup } from '../../app/backup/scheduler';
import { exportWorkouts, importWorkouts } from '../../app/commands/workoutFile';
import { db } from '../../db/schema';
import {
  checkWorkoutFileSize,
  parseWorkoutFile,
  type WorkoutFileRejection,
} from '../../domain/workoutFile/format';
import { buildWorkoutSkill, WORKOUT_SKILL_FILE_NAME } from '../../domain/workoutFile/skill';
import { saveExport } from '../../platform/fileExport';
import { SectionCard } from '../components/SectionCard';
import { workoutsCopy } from '../copy/workouts';

const LOADING = 'loading' as const;
const FAILED = 'error' as const;

type Status = { kind: 'idle' } | { kind: 'line'; text: string; newExercises: string[] };

const IDLE: Status = { kind: 'idle' };

function line(text: string, newExercises: string[] = []): Status {
  return { kind: 'line', text, newExercises };
}

function rejectedLine(reason: WorkoutFileRejection, at: string): string {
  const copy = workoutsCopy.file.rejected;
  return reason === 'invalid' ? copy.invalid(at) : copy[reason];
}

/** Workouts > Saved: export every saved workout, or import a workouts file (additive only). */
export function WorkoutFileSection() {
  const [busy, setBusy] = useState<'export' | 'import' | 'skill' | null>(null);
  const [status, setStatus] = useState<Status>(IDLE);
  const fileInput = useRef<HTMLInputElement>(null);
  // The ref closes the gap between a tap and the disabled state reaching the DOM (single-flight).
  const running = useRef(false);

  // The querier catches: useLiveQuery would rethrow a failed read from render.
  const count = useLiveQuery(
    async () => {
      try {
        return await db.templates.count();
      } catch {
        return FAILED;
      }
    },
    [],
    LOADING,
  );

  async function onExport() {
    if (running.current) return;
    running.current = true;
    setBusy('export');
    try {
      const { fileName, json, count: written } = await exportWorkouts(db);
      if (written === 0) {
        setStatus(line(workoutsCopy.file.nothingToExport));
        return;
      }
      const result = await saveExport(fileName, json, workoutsCopy.file.shareTitle);
      setStatus(
        line(
          result === 'cancelled'
            ? workoutsCopy.file.exportCancelled
            : workoutsCopy.file.exported(fileName),
        ),
      );
    } catch {
      setStatus(line(workoutsCopy.file.exportFailed));
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  async function onSkill() {
    if (running.current) return;
    running.current = true;
    setBusy('skill');
    try {
      const result = await saveExport(
        WORKOUT_SKILL_FILE_NAME,
        buildWorkoutSkill(),
        workoutsCopy.file.skillShareTitle,
        'text/markdown',
      );
      setStatus(
        line(
          result === 'cancelled'
            ? workoutsCopy.file.exportCancelled
            : workoutsCopy.file.skillSaved(WORKOUT_SKILL_FILE_NAME),
        ),
      );
    } catch {
      setStatus(line(workoutsCopy.file.skillFailed));
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  async function onFileChosen(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    // Reset so choosing the same file again fires another change event.
    input.value = '';
    if (!file || running.current) return;
    running.current = true;
    setBusy('import');
    try {
      const tooLarge = checkWorkoutFileSize(file.size);
      if (tooLarge) {
        setStatus(line(rejectedLine(tooLarge, '')));
        return;
      }
      let text: string;
      try {
        text = await file.text();
      } catch {
        setStatus(line(rejectedLine('invalid', '')));
        return;
      }
      const parsed = parseWorkoutFile(text);
      if (!parsed.ok) {
        setStatus(line(rejectedLine(parsed.reason, parsed.at)));
        return;
      }
      const outcome = await importWorkouts(db, parsed.file);
      if (outcome.kind === 'imported') {
        setStatus(line(workoutsCopy.file.imported(outcome.workouts), outcome.newExercises));
        void requestBackup('workout-change');
      } else {
        setStatus(line(workoutsCopy.file.importFailed));
      }
    } catch {
      setStatus(line(workoutsCopy.file.importFailed));
    } finally {
      running.current = false;
      setBusy(null);
    }
  }

  return (
    <SectionCard heading={workoutsCopy.file.heading}>
      <Text fontSize="13px" color="fg.muted">
        {workoutsCopy.file.help}
      </Text>
      <Stack gap="3" align="stretch">
        <Button
          variant="subtle"
          colorPalette="gray"
          disabled={busy !== null || count === LOADING || count === FAILED || count === 0}
          aria-busy={busy === 'export'}
          onClick={onExport}
        >
          {busy === 'export' ? workoutsCopy.file.exporting : workoutsCopy.file.exportButton}
        </Button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json,text/plain,.txt"
          hidden
          tabIndex={-1}
          data-testid="workout-file-input"
          onChange={onFileChosen}
        />
        <Button
          variant="subtle"
          colorPalette="gray"
          disabled={busy !== null}
          aria-busy={busy === 'import'}
          onClick={() => fileInput.current?.click()}
        >
          {busy === 'import' ? workoutsCopy.file.importing : workoutsCopy.file.importButton}
        </Button>
        <Text fontSize="13px" color="fg.muted">
          {workoutsCopy.file.skillHelp}
        </Text>
        <Button variant="subtle" colorPalette="gray" disabled={busy !== null} onClick={onSkill}>
          {workoutsCopy.file.skillButton}
        </Button>
        <Text fontSize="13px" color="fg.muted" role="status" data-testid="workout-file-status">
          {status.kind === 'line' ? status.text : ''}
        </Text>
        {status.kind === 'line' && status.newExercises.length > 0 ? (
          <Text fontSize="13px" color="fg.muted">
            {workoutsCopy.file.newExercises(status.newExercises.join(', '))}
          </Text>
        ) : null}
      </Stack>
    </SectionCard>
  );
}
