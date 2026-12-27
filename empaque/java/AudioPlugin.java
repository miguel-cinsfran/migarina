package com.miguelinsfran.migarina;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.AudioPlaybackConfiguration;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.List;

// La foto se saca en onStart, antes de que la página vuelva a sonar: si se
// midiera al preguntar, la propia app saldría como ajena.
@CapacitorPlugin(name = "Audio")
public class AudioPlugin extends Plugin {

    private volatile boolean otraAppSonando = false;

    @Override
    public void load() {
        actualizar();
    }

    @Override
    protected void handleOnStart() {
        actualizar();
    }

    @PluginMethod
    public void otraApp(PluginCall call) {
        JSObject datos = new JSObject();
        datos.put("sonando", otraAppSonando);
        call.resolve(datos);
    }

    private void actualizar() {
        try {
            AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (audio == null) {
                otraAppSonando = false;
            } else if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
                otraAppSonando = audio.isMusicActive();
            } else {
                otraAppSonando = suenaAlgo(audio);
            }
        } catch (Exception error) {
            otraAppSonando = false;
        }
    }

    private boolean suenaAlgo(AudioManager audio) {
        if (audio.getMode() != AudioManager.MODE_NORMAL) return true;
        List<AudioPlaybackConfiguration> activos = audio.getActivePlaybackConfigurations();
        if (activos == null) return false;
        for (AudioPlaybackConfiguration activo : activos) {
            int uso = activo.getAudioAttributes().getUsage();
            if (uso == AudioAttributes.USAGE_MEDIA ||
                uso == AudioAttributes.USAGE_GAME ||
                uso == AudioAttributes.USAGE_VOICE_COMMUNICATION) {
                return true;
            }
        }
        return false;
    }
}
