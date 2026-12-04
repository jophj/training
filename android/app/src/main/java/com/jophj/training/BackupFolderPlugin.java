package com.jophj.training;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.UriPermission;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import androidx.documentfile.provider.DocumentFile;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.regex.Pattern;

/**
 * Writes the rolling backup into a folder the user picked once through the system folder picker
 * (Storage Access Framework tree URI with a persisted grant, D-01).
 *
 * The plugin only ever creates, overwrites, lists or deletes files named like
 * training-backup-YYYY-MM-DD.json or training-pre-import-YYYY-MM-DD-HHmmss.json (D-04, T-01-18).
 * Messages are neutral and file contents are never logged.
 */
@CapacitorPlugin(name = "BackupFolder")
public class BackupFolderPlugin extends Plugin {

    private static final Pattern BACKUP_NAME = Pattern.compile("^training-backup-\\d{4}-\\d{2}-\\d{2}\\.json$");
    private static final Pattern PRE_IMPORT_NAME = Pattern.compile("^training-pre-import-\\d{4}-\\d{2}-\\d{2}-\\d{6}\\.json$");
    private static final int RW_FLAGS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;

    private static boolean isOwnFileName(String name) {
        return name != null && (BACKUP_NAME.matcher(name).matches() || PRE_IMPORT_NAME.matcher(name).matches());
    }

    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        intent.addFlags(RW_FLAGS | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(call, intent, "pickResult");
    }

    @ActivityCallback
    private void pickResult(PluginCall call, ActivityResult result) {
        if (call == null) {
            return;
        }
        Intent data = result.getData();
        if (result.getResultCode() != Activity.RESULT_OK || data == null || data.getData() == null) {
            JSObject cancelled = new JSObject();
            cancelled.put("cancelled", true);
            call.resolve(cancelled);
            return;
        }
        Uri uri = data.getData();
        try {
            // Without this the grant lasts only until the next device restart (Pitfall 2).
            getContext().getContentResolver().takePersistableUriPermission(uri, data.getFlags() & RW_FLAGS);
            DocumentFile tree = DocumentFile.fromTreeUri(getContext(), uri);
            JSObject chosen = new JSObject();
            chosen.put("uri", uri.toString());
            chosen.put("name", tree == null || tree.getName() == null ? "" : tree.getName());
            call.resolve(chosen);
        } catch (RuntimeException e) {
            call.reject("The folder could not be used.");
        }
    }

    @PluginMethod
    public void status(PluginCall call) {
        String uriText = call.getString("uri");
        JSObject out = new JSObject();
        out.put("status", uriText != null && folderIsAvailable(uriText) ? "ok" : "unavailable");
        call.resolve(out);
    }

    @PluginMethod
    public void write(PluginCall call) {
        String fileName = call.getString("fileName");
        String text = call.getString("text");
        DocumentFile dir = ownedFolder(call.getString("uri"));
        if (dir == null || text == null || !isOwnFileName(fileName)) {
            call.reject("The backup could not be written.");
            return;
        }
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        try {
            DocumentFile file = dir.findFile(fileName);
            if (file == null) {
                file = dir.createFile("application/json", fileName);
                if (file != null && !fileName.equals(file.getName())) {
                    // The provider renamed the new file; keep the folder free of strays.
                    file.delete();
                    file = null;
                }
            }
            if (file == null) {
                call.reject("The backup could not be written.");
                return;
            }
            // "wt" truncates: a shorter same-day backup must not leave old trailing bytes (Pitfall 3).
            try (OutputStream out = getContext().getContentResolver().openOutputStream(file.getUri(), "wt")) {
                if (out == null) {
                    call.reject("The backup could not be written.");
                    return;
                }
                out.write(bytes);
                out.flush();
            }
            if (file.length() != bytes.length) {
                call.reject("The backup could not be verified.");
                return;
            }
            JSObject written = new JSObject();
            written.put("bytes", bytes.length);
            call.resolve(written);
        } catch (IOException | RuntimeException e) {
            call.reject("The backup could not be written.");
        }
    }

    @PluginMethod
    public void list(PluginCall call) {
        DocumentFile dir = ownedFolder(call.getString("uri"));
        if (dir == null) {
            call.reject("The folder is unavailable.");
            return;
        }
        try {
            JSArray files = new JSArray();
            for (DocumentFile file : dir.listFiles()) {
                String name = file.getName();
                if (!file.isFile() || !isOwnFileName(name)) {
                    continue;
                }
                JSObject entry = new JSObject();
                entry.put("name", name);
                entry.put("size", file.length());
                entry.put("lastModified", file.lastModified());
                files.put(entry);
            }
            JSObject out = new JSObject();
            out.put("files", files);
            call.resolve(out);
        } catch (RuntimeException e) {
            call.reject("The folder could not be listed.");
        }
    }

    @PluginMethod
    public void remove(PluginCall call) {
        String fileName = call.getString("fileName");
        DocumentFile dir = ownedFolder(call.getString("uri"));
        if (dir == null || !isOwnFileName(fileName)) {
            call.reject("The file could not be removed.");
            return;
        }
        try {
            DocumentFile file = dir.findFile(fileName);
            if (file != null && file.isFile() && !file.delete()) {
                call.reject("The file could not be removed.");
                return;
            }
            call.resolve();
        } catch (RuntimeException e) {
            call.reject("The file could not be removed.");
        }
    }

    @PluginMethod
    public void release(PluginCall call) {
        String uriText = call.getString("uri");
        if (uriText != null) {
            try {
                getContext().getContentResolver().releasePersistableUriPermission(Uri.parse(uriText), RW_FLAGS);
            } catch (RuntimeException e) {
                // The grant is already gone; nothing to release.
            }
        }
        call.resolve();
    }

    /** True when the persisted write grant for the tree is still held and the folder still exists. */
    private boolean folderIsAvailable(String uriText) {
        return ownedFolder(uriText) != null;
    }

    /**
     * The folder as a DocumentFile, only while a persisted write grant for exactly this tree URI is
     * held and the folder exists. Every operation goes through this, so nothing outside the
     * folder the user granted is reachable.
     */
    private DocumentFile ownedFolder(String uriText) {
        if (uriText == null) {
            return null;
        }
        try {
            Uri uri = Uri.parse(uriText);
            Context context = getContext();
            ContentResolver resolver = context.getContentResolver();
            List<UriPermission> grants = resolver.getPersistedUriPermissions();
            boolean granted = false;
            for (UriPermission grant : grants) {
                if (grant.getUri().equals(uri) && grant.isWritePermission()) {
                    granted = true;
                    break;
                }
            }
            if (!granted) {
                return null;
            }
            DocumentFile tree = DocumentFile.fromTreeUri(context, uri);
            return tree != null && tree.exists() && tree.isDirectory() ? tree : null;
        } catch (RuntimeException e) {
            return null;
        }
    }
}
