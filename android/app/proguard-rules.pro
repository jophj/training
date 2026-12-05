# Add project specific ProGuard rules here.
# You can control the set of applied configuration files using the
# proguardFiles setting in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# If your project uses WebView with JS, uncomment the following
# and specify the fully qualified class name to the JavaScript interface
# class:
#-keepclassmembers class fqcn.of.javascript.interface.for.webview {
#   public *;
#}

# Uncomment this to preserve the line number information for
# debugging stack traces.
#-keepattributes SourceFile,LineNumberTable

# If you keep the line number information, uncomment this to
# hide the original source file name.
#-renamesourcefileattribute SourceFile

# BackupFolder plugin (rolling backup, D-01). The Capacitor bridge finds the plugin class and
# calls its methods by name, and finds activity result callbacks by reflection, so R8 must not
# rename or remove them (T-01-22).
-keep class com.jophj.training.BackupFolderPlugin { *; }
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keepclassmembers class * {
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
}

# Rest alert and keep-awake plugins (LOG-06, SESS-11, T-03-20). The bridge reaches the plugin classes
# by name, and the manifest names the alarm, dismiss and boot receivers and the asset provider of
# local-notifications, so R8 must not rename or strip anything in these two packages.
-keep class com.capacitorjs.plugins.localnotifications.** { *; }
-keep class com.getcapacitor.community.keepawake.** { *; }
