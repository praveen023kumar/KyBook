package com.kybook.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "DeviceFileSaver")
public class DeviceFileSaverPlugin extends Plugin {
    private static final String STAGED_FILENAME = "pending_export.bin";

    private File getStagedFile() {
        return new File(getContext().getCacheDir(), STAGED_FILENAME);
    }

    @PluginMethod
    public void stageStart(PluginCall call) {
        File staged = getStagedFile();
        if (staged.exists() && !staged.delete()) {
            call.reject("Unable to prepare temporary export file.");
            return;
        }
        call.resolve();
    }

    @PluginMethod
    public void stageChunk(PluginCall call) {
        String base64Data = call.getString("data");
        if (base64Data == null) {
            call.reject("Missing chunk data.");
            return;
        }

        byte[] chunk;
        try {
            chunk = Base64.decode(base64Data, Base64.DEFAULT);
        } catch (IllegalArgumentException e) {
            call.reject("Invalid chunk data.", e);
            return;
        }

        try (FileOutputStream out = new FileOutputStream(getStagedFile(), true)) {
            out.write(chunk);
            out.flush();
            call.resolve();
        } catch (Exception e) {
            call.reject("Failed to stage export data.", e);
        }
    }

    @PluginMethod
    public void commitStagedFile(PluginCall call) {
        String filename = call.getString("filename");
        String mimeType = call.getString("mimeType", "application/octet-stream");

        if (filename == null || filename.isEmpty()) {
            call.reject("Missing filename.");
            return;
        }

        if (!getStagedFile().exists()) {
            call.reject("No staged file data found.");
            return;
        }

        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mimeType);
        intent.putExtra(Intent.EXTRA_TITLE, filename);

        // Only filename and mimeType are on `call`, keeping savedInstanceState tiny.
        startActivityForResult(call, intent, "handleSaveResult");
    }

    @ActivityCallback
    public void handleSaveResult(PluginCall call, ActivityResult result) {
        File staged = getStagedFile();

        if (call == null) {
            if (staged.exists()) {
                //noinspection ResultOfMethodCallIgnored
                staged.delete();
            }
            return;
        }

        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            if (staged.exists()) {
                //noinspection ResultOfMethodCallIgnored
                staged.delete();
            }
            JSObject ret = new JSObject();
            ret.put("saved", false);
            ret.put("cancelled", true);
            call.resolve(ret);
            return;
        }

        Uri uri = result.getData().getData();
        if (uri == null || !staged.exists()) {
            call.reject("No destination or staged data available.");
            return;
        }

        try (
            InputStream in = new FileInputStream(staged);
            OutputStream out = getContext().getContentResolver().openOutputStream(uri)
        ) {
            if (out == null) {
                call.reject("Unable to open destination file.");
                return;
            }
            byte[] buffer = new byte[16384];
            int read;
            while ((read = in.read(buffer)) != -1) {
                out.write(buffer, 0, read);
            }
            out.flush();

            JSObject ret = new JSObject();
            ret.put("saved", true);
            ret.put("cancelled", false);
            ret.put("uri", uri.toString());
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to save file to device.", e);
        } finally {
            if (staged.exists()) {
                //noinspection ResultOfMethodCallIgnored
                staged.delete();
            }
        }
    }
}
