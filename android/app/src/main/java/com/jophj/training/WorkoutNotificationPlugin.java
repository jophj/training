package com.jophj.training;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import androidx.core.app.NotificationCompat;
import androidx.lifecycle.Lifecycle;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "WorkoutNotification",
    permissions = @Permission(alias = "notifications", strings = Manifest.permission.POST_NOTIFICATIONS)
)
public class WorkoutNotificationPlugin extends Plugin {
    private static final String CHANNEL = "active-workout";
    private static final int NOTIFICATION_ID = 7902;
    private static final String OPEN_WORKOUT = "com.jophj.training.OPEN_WORKOUT";
    private static final String SESSION_ID = "sessionId";

    // Accessed on the activity's main thread, including the permission callback and resume.
    private Workout workout;

    private record Workout(String id, String label, long startedAt, long restStartedAt) {}

    @Override
    public void load() {
        openWorkout(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        openWorkout(intent);
    }

    private void openWorkout(Intent intent) {
        if (intent == null || !OPEN_WORKOUT.equals(intent.getAction())) return;
        String id = intent.getStringExtra(SESSION_ID);
        intent.removeExtra(SESSION_ID);
        if (id == null) return;
        JSObject event = new JSObject();
        event.put(SESSION_ID, id);
        notifyListeners("openWorkout", event, true);
    }

    @PluginMethod
    public void update(PluginCall call) {
        String id = call.getString(SESSION_ID);
        long startedAt = call.getData().optLong("startedAt", -1);
        if (id != null && startedAt < 0) {
            call.reject("Workout start time is missing.");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (id == null) {
                workout = null;
                getContext().getSystemService(NotificationManager.class).cancel(NOTIFICATION_ID);
            } else {
                workout = new Workout(
                    id,
                    call.getString("label", getContext().getString(R.string.workout_notification_channel)),
                    startedAt,
                    call.getData().optLong("restStartedAt", -1)
                );
                if (shouldRequestPermission()) {
                    getContext().getSharedPreferences(CHANNEL, Context.MODE_PRIVATE)
                        .edit().putBoolean("asked", true).apply();
                    requestPermissionForAlias("notifications", call, "permissionResult");
                    return;
                }
                showWorkout();
            }
            call.resolve();
        });
    }

    private boolean shouldRequestPermission() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
            && getPermissionState("notifications") != PermissionState.GRANTED
            && getActivity().getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.RESUMED)
            && !getContext().getSharedPreferences(CHANNEL, Context.MODE_PRIVATE).getBoolean("asked", false);
    }

    @PermissionCallback
    private void permissionResult(PluginCall call) {
        showWorkout();
        call.resolve();
    }

    @Override
    protected void handleOnResume() {
        showWorkout();
    }

    private void showWorkout() {
        if (workout == null) return;
        Context context = getContext();
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        if (!notifications.areNotificationsEnabled()) return;

        NotificationChannel channel = new NotificationChannel(
            CHANNEL, context.getString(R.string.workout_notification_channel), NotificationManager.IMPORTANCE_LOW
        );
        channel.setShowBadge(false);
        notifications.createNotificationChannel(channel);

        Intent launch = new Intent(context, MainActivity.class)
            .setAction(OPEN_WORKOUT)
            .putExtra(SESSION_ID, workout.id());
        PendingIntent open = PendingIntent.getActivity(
            context, NOTIFICATION_ID, launch, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
        );
        RemoteViews content = new RemoteViews(context.getPackageName(), R.layout.notification_workout);
        content.setTextViewText(R.id.workout_notification_title, workout.label());
        long now = System.currentTimeMillis();
        long elapsed = SystemClock.elapsedRealtime();
        // System UI runs these chronometers directly, even when Android suspends the WebView.
        content.setChronometer(
            R.id.workout_notification_session, chronometerBase(workout.startedAt(), now, elapsed),
            context.getString(R.string.workout_notification_session_clock), true
        );
        if (workout.restStartedAt() >= 0) {
            content.setViewVisibility(R.id.workout_notification_rest, View.VISIBLE);
            content.setChronometer(
                R.id.workout_notification_rest, chronometerBase(workout.restStartedAt(), now, elapsed),
                context.getString(R.string.workout_notification_rest_clock), true
            );
        }

        NotificationCompat.Builder notification = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_rest)
            .setContentTitle(workout.label())
            .setContentIntent(open)
            .setCustomContentView(content)
            .setCustomBigContentView(content)
            .setStyle(new NotificationCompat.DecoratedCustomViewStyle())
            .setCategory(NotificationCompat.CATEGORY_STATUS)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .setShowWhen(false)
            .setOnlyAlertOnce(true)
            .setOngoing(true);
        notifications.notify(NOTIFICATION_ID, notification.build());
    }

    private static long chronometerBase(long startedAt, long now, long elapsed) {
        return elapsed - Math.max(0, now - startedAt);
    }
}
