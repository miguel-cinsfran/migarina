package com.miguelinsfran.migarina;

import android.os.Bundle;
import android.view.MotionEvent;
import android.view.View;
import android.view.accessibility.AccessibilityEvent;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(ActualizadorPlugin.class);
        registerPlugin(AudioPlugin.class);
        super.onCreate(savedInstanceState);
        getBridge().getWebView().setOnHoverListener((vista, evento) -> {
            if (evento.getActionMasked() == MotionEvent.ACTION_HOVER_EXIT) {
                vista.post(() -> avisarFinDeExploracion(vista));
            }
            return false;
        });
    }

    // Android da la exploración por terminada con este evento. La vista web no
    // lo manda, y entonces espera 300 ms y pierde el doble toque inmediato.
    private void avisarFinDeExploracion(View vista) {
        vista.sendAccessibilityEvent(AccessibilityEvent.TYPE_VIEW_HOVER_EXIT);
    }
}
