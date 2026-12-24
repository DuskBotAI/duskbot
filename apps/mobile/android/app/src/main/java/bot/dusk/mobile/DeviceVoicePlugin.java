package bot.dusk.mobile;

import android.media.AudioAttributes;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The phone's own voice (android.speech.tts.TextToSpeech) for a server with none; Android's WebView has no
 * speechSynthesis. It plays on the media stream, so the ringer's silent mode leaves it audible.
 */
@CapacitorPlugin(name = "DuskVoice")
public class DeviceVoicePlugin extends Plugin {

    private final Handler main = new Handler(Looper.getMainLooper());
    // all state below is touched on the main thread only
    private TextToSpeech tts;
    private boolean ready;
    private boolean failed;
    private int next;
    private final Map<String, PluginCall> pending = new HashMap<>();
    private final Map<String, Integer> ids = new HashMap<>();
    private final List<Runnable> waiting = new ArrayList<>();

    private void engine(Runnable then) {
        if (ready) { then.run(); return; }
        waiting.add(then);
        if (tts != null) return;
        tts = new TextToSpeech(getContext(), (status) -> main.post(() -> {
            ready = status == TextToSpeech.SUCCESS;
            failed = !ready;
            if (ready) {
                tts.setAudioAttributes(new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build());
                tts.setOnUtteranceProgressListener(new Progress());
            }
            List<Runnable> queued = new ArrayList<>(waiting);
            waiting.clear();
            for (Runnable run : queued) run.run();
        }));
    }

    /** The most natural installed voice for a language: on the phone, not needing the network, in the wanted region (another region's voice speaks with its accent), highest quality. */
    static Voice pick(TextToSpeech tts, Locale wanted) {
        Voice best = null;
        int bestScore = Integer.MIN_VALUE;
        try {
            for (Voice voice : tts.getVoices()) {
                if (!voice.getLocale().getLanguage().equals(wanted.getLanguage())) continue;
                if (voice.getFeatures() != null && voice.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) continue;
                int score = voice.getQuality() + (voice.isNetworkConnectionRequired() ? -1000 : 0)
                    + (voice.getLocale().getCountry().equals(wanted.getCountry()) ? 600 : 0);
                if (score > bestScore) { best = voice; bestScore = score; }
            }
        } catch (RuntimeException ignored) {
            // some engines throw while their voice list is still loading
        }
        return best;
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "").trim();
        int id = call.getInt("id", 0);
        String language = call.getString("language");
        double rate = call.getDouble("rate", 1.0);
        main.post(() -> engine(() -> {
            if (text.isEmpty()) { resolve(call, "done"); return; }
            if (failed) { resolve(call, "failed"); return; }
            Locale locale = language == null || language.isEmpty() ? Locale.getDefault() : Locale.forLanguageTag(language);
            if (locale.getCountry().isEmpty() && locale.getLanguage().equals(Locale.getDefault().getLanguage())) locale = Locale.getDefault();
            Voice voice = pick(tts, locale);
            if (voice != null) tts.setVoice(voice);
            else tts.setLanguage(locale);
            tts.setSpeechRate((float) Math.max(0.5, Math.min(2.0, rate)));
            String key = "dusk-" + (next += 1);
            pending.put(key, call);
            ids.put(key, id);
            Bundle params = new Bundle();
            if (tts.speak(text, TextToSpeech.QUEUE_ADD, params, key) != TextToSpeech.SUCCESS) settle(key, "failed");
        }));
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> {
            if (tts != null && ready) tts.stop();
            for (PluginCall one : new ArrayList<>(pending.values())) resolve(one, "stopped");
            pending.clear();
            ids.clear();
            call.resolve();
        });
    }

    private static void resolve(PluginCall call, String status) {
        JSObject result = new JSObject();
        result.put("status", status);
        call.resolve(result);
    }

    private void settle(String key, String status) {
        PluginCall call = pending.remove(key);
        ids.remove(key);
        if (call != null) resolve(call, status);
    }

    private final class Progress extends UtteranceProgressListener {
        @Override
        public void onStart(String key) {
            main.post(() -> {
                Integer id = ids.get(key);
                if (id == null) return;
                JSObject event = new JSObject();
                event.put("id", id);
                notifyListeners("start", event);
            });
        }

        @Override
        public void onDone(String key) {
            main.post(() -> settle(key, "done"));
        }

        @Override
        public void onStop(String key, boolean interrupted) {
            main.post(() -> settle(key, "stopped"));
        }

        @Override
        @Deprecated
        public void onError(String key) {
            main.post(() -> settle(key, "failed"));
        }

        @Override
        public void onError(String key, int code) {
            main.post(() -> settle(key, "failed"));
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (tts != null) tts.shutdown();
        tts = null;
        ready = false;
    }
}
