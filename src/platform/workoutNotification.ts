import { Capacitor, type PluginListenerHandle, registerPlugin } from '@capacitor/core';

type WorkoutNotificationState =
  | { sessionId: null }
  | { sessionId: string; label: string; startedAt: number; restStartedAt?: number };

type WorkoutNotificationPlugin = {
  update(state: WorkoutNotificationState): Promise<void>;
  addListener(
    event: 'openWorkout',
    listener: (event: { sessionId: string }) => void,
  ): Promise<PluginListenerHandle>;
};

export const workoutNotification = registerPlugin<WorkoutNotificationPlugin>('WorkoutNotification');

export function supportsWorkoutNotification(): boolean {
  return (
    Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('WorkoutNotification')
  );
}
