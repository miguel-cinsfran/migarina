package com.miguelinsfran.migarina;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import androidx.core.content.IntentCompat;

// Recibe de Android cómo terminó la instalación. No se exporta: abre la
// pantalla que viene en el aviso, y otra aplicación podría mandar la suya.
public class InstalacionReceiver extends BroadcastReceiver {

    static final String SOLA = "sola";
    static final String CANAL = "canal";
    static final String TITULO = "titulo";
    static final String TEXTO = "texto";

    private static final String ID_CANAL = "actualizaciones";
    private static final int ID_AVISO = 9200;

    @Override
    public void onReceive(Context contexto, Intent aviso) {
        int estado = aviso.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (estado == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent pedido = IntentCompat.getParcelableExtra(aviso, Intent.EXTRA_INTENT, Intent.class);
            // Con la aplicación cerrada Android no deja abrir la pregunta.
            if (aviso.getBooleanExtra(SOLA, false) || pedido == null) {
                ActualizadorPlugin.informar("porConfirmar");
            } else {
                contexto.startActivity(pedido.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            }
        } else if (estado == PackageInstaller.STATUS_SUCCESS) {
            avisarHecha(contexto, aviso);
        } else if (estado == PackageInstaller.STATUS_FAILURE_ABORTED) {
            ActualizadorPlugin.informar("cancelada");
        } else {
            ActualizadorPlugin.informar("fallo");
        }
    }

    // Al actualizarse, la aplicación se cierra: sin este aviso no queda nada
    // en pantalla que diga qué pasó ni por dónde volver.
    private void avisarHecha(Context contexto, Intent aviso) {
        NotificationManager avisos = (NotificationManager) contexto.getSystemService(Context.NOTIFICATION_SERVICE);
        Intent abrir = contexto.getPackageManager().getLaunchIntentForPackage(contexto.getPackageName());
        if (avisos == null || abrir == null) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            avisos.createNotificationChannel(
                new NotificationChannel(ID_CANAL, aviso.getStringExtra(CANAL), NotificationManager.IMPORTANCE_DEFAULT)
            );
        }
        avisos.notify(
            ID_AVISO,
            new NotificationCompat.Builder(contexto, ID_CANAL)
                .setSmallIcon(R.drawable.ic_stat_miga)
                .setContentTitle(aviso.getStringExtra(TITULO))
                .setContentText(aviso.getStringExtra(TEXTO))
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(contexto, 0, abrir, PendingIntent.FLAG_IMMUTABLE))
                .build()
        );
    }
}
