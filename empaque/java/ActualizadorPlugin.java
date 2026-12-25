package com.miguelinsfran.migarina;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.net.ConnectivityManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.lang.ref.WeakReference;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;

// Baja la versión nueva, comprueba su huella y se la entrega a Android, que
// solo la acepta si está firmada con la misma clave que la instalada.
@CapacitorPlugin(name = "Actualizador")
public class ActualizadorPlugin extends Plugin {

    private static final long TOPE = 100L * 1024 * 1024;
    private static final String TERMINACION = ".apk";
    private static WeakReference<ActualizadorPlugin> vivo = new WeakReference<>(null);

    private final ExecutorService hilo = Executors.newSingleThreadExecutor();
    private final AtomicBoolean ocupado = new AtomicBoolean(false);
    private volatile boolean cancelada = false;

    @Override
    public void load() {
        vivo = new WeakReference<>(this);
    }

    static void informar(String estado) {
        ActualizadorPlugin plugin = vivo.get();
        if (plugin == null) return;
        JSObject datos = new JSObject();
        datos.put("estado", estado);
        plugin.notifyListeners("instalacion", datos, true);
    }

    @PluginMethod
    public void estado(PluginCall call) {
        JSObject datos = new JSObject();
        datos.put("puedeInstalar", tienePermiso());
        datos.put("puedeSola", Build.VERSION.SDK_INT >= Build.VERSION_CODES.S);
        datos.put("redMedida", esRedMedida());
        File apk = descargada();
        datos.put("descargada", apk == null ? "" : apk.getName().replace(TERMINACION, ""));
        call.resolve(datos);
    }

    @PluginMethod
    public void descargar(PluginCall call) {
        String direccion = call.getString("url", "");
        String huella = call.getString("sha256", "").toLowerCase(Locale.ROOT);
        if (!esOrigenPermitido(direccion) || !huella.matches("[0-9a-f]{64}")) {
            call.reject("El origen de la descarga no es válido.", "ORIGEN");
            return;
        }
        if (!ocupado.compareAndSet(false, true)) {
            call.reject("Ya hay una descarga en curso.", "OCUPADO");
            return;
        }
        cancelada = false;
        hilo.execute(() -> {
            try {
                bajar(call, direccion, huella);
            } finally {
                ocupado.set(false);
            }
        });
    }

    @PluginMethod
    public void cancelar(PluginCall call) {
        cancelada = true;
        call.resolve();
    }

    @PluginMethod
    public void abrirPermiso(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            permisoVisto(call, null);
            return;
        }
        Uri propia = Uri.parse("package:" + getContext().getPackageName());
        startActivityForResult(call, new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, propia), "permisoVisto");
    }

    @ActivityCallback
    private void permisoVisto(PluginCall call, ActivityResult resultado) {
        if (call == null) return;
        JSObject datos = new JSObject();
        datos.put("puedeInstalar", tienePermiso());
        call.resolve(datos);
    }

    @PluginMethod
    public void instalar(PluginCall call) {
        hilo.execute(() -> {
            File apk = descargada();
            if (apk == null) {
                call.reject("No hay ninguna versión descargada.", "SIN_DESCARGA");
                return;
            }
            try {
                entregar(call, apk);
                call.resolve();
            } catch (IOException | RuntimeException error) {
                call.reject(error.getMessage(), "INSTALACION");
            }
        });
    }

    private void bajar(PluginCall call, String direccion, String huella) {
        File parcial = new File(carpeta(), "parcial");
        HttpURLConnection conexion = null;
        try {
            vaciar();
            conexion = (HttpURLConnection) new URL(direccion).openConnection();
            conexion.setConnectTimeout(15000);
            conexion.setReadTimeout(30000);
            if (conexion.getResponseCode() != HttpURLConnection.HTTP_OK) {
                call.reject("Respuesta " + conexion.getResponseCode(), "RED");
                return;
            }
            long total = conexion.getContentLengthLong();
            // Android copia el archivo al instalarlo: hace falta el doble.
            if (total > TOPE || carpeta().getUsableSpace() < total * 2) {
                call.reject("No alcanza el espacio.", "ESPACIO");
                return;
            }
            String obtenida = copiarCon(conexion, parcial, total);
            if (cancelada) {
                call.reject("Descarga cancelada.", "CANCELADA");
            } else if (!huella.equals(obtenida)) {
                call.reject("La huella no coincide.", "HUELLA");
            } else if (!parcial.renameTo(new File(carpeta(), huella + TERMINACION))) {
                call.reject("No se pudo guardar.", "ESPACIO");
            } else {
                call.resolve();
            }
        } catch (IOException | NoSuchAlgorithmException error) {
            call.reject(error.getMessage(), cancelada ? "CANCELADA" : "RED");
        } finally {
            parcial.delete();
            if (conexion != null) conexion.disconnect();
        }
    }

    private String copiarCon(HttpURLConnection conexion, File destino, long total)
        throws IOException, NoSuchAlgorithmException {
        MessageDigest resumen = MessageDigest.getInstance("SHA-256");
        long recibidos = 0;
        int avisado = -1;
        byte[] bloque = new byte[64 * 1024];
        try (InputStream entrada = conexion.getInputStream(); OutputStream salida = new FileOutputStream(destino)) {
            int leidos;
            while (!cancelada && (leidos = entrada.read(bloque)) != -1) {
                recibidos += leidos;
                if (recibidos > TOPE) throw new IOException("La descarga es demasiado grande.");
                resumen.update(bloque, 0, leidos);
                salida.write(bloque, 0, leidos);
                int porcentaje = total > 0 ? (int) (recibidos * 100 / total) : 0;
                if (porcentaje != avisado) {
                    avisado = porcentaje;
                    JSObject datos = new JSObject();
                    datos.put("porcentaje", porcentaje);
                    notifyListeners("progreso", datos);
                }
            }
        }
        StringBuilder texto = new StringBuilder();
        for (byte parte : resumen.digest()) texto.append(String.format(Locale.ROOT, "%02x", parte));
        return texto.toString();
    }

    private void entregar(PluginCall call, File apk) throws IOException {
        Context contexto = getContext();
        PackageInstaller instalador = contexto.getPackageManager().getPackageInstaller();
        for (PackageInstaller.SessionInfo vieja : instalador.getMySessions()) {
            try {
                instalador.abandonSession(vieja.getSessionId());
            } catch (SecurityException error) {
                // Android ya la cerró por su cuenta.
            }
        }
        PackageInstaller.SessionParams parametros = new PackageInstaller.SessionParams(
            PackageInstaller.SessionParams.MODE_FULL_INSTALL
        );
        parametros.setAppPackageName(contexto.getPackageName());
        parametros.setSize(apk.length());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            parametros.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        int numero = instalador.createSession(parametros);
        try (PackageInstaller.Session sesion = instalador.openSession(numero)) {
            try (
                InputStream entrada = new FileInputStream(apk);
                OutputStream salida = sesion.openWrite("migarina", 0, apk.length())
            ) {
                byte[] bloque = new byte[64 * 1024];
                int leidos;
                while ((leidos = entrada.read(bloque)) != -1) salida.write(bloque, 0, leidos);
                sesion.fsync(salida);
            }
            Intent resultado = new Intent(contexto, InstalacionReceiver.class)
                .putExtra(InstalacionReceiver.SOLA, call.getBoolean("sola", false))
                .putExtra(InstalacionReceiver.CANAL, call.getString("canal", ""))
                .putExtra(InstalacionReceiver.TITULO, call.getString("titulo", ""))
                .putExtra(InstalacionReceiver.TEXTO, call.getString("texto", ""));
            // Android completa este aviso con el resultado, y por eso no puede
            // ser inmutable. Apunta a un receptor cerrado a otras aplicaciones.
            int banderas = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) banderas |= PendingIntent.FLAG_MUTABLE;
            sesion.commit(PendingIntent.getBroadcast(contexto, numero, resultado, banderas).getIntentSender());
        }
    }

    // La carpeta queda fuera de la copia de Android: el APK se comería el
    // espacio que Google da para los datos.
    private File carpeta() {
        File carpeta = new File(getContext().getNoBackupFilesDir(), "actualizacion");
        carpeta.mkdirs();
        return carpeta;
    }

    private void vaciar() {
        File[] archivos = carpeta().listFiles();
        if (archivos == null) return;
        for (File archivo : archivos) archivo.delete();
    }

    private File descargada() {
        File[] archivos = carpeta().listFiles((lugar, nombre) -> nombre.endsWith(TERMINACION));
        if (archivos == null || archivos.length == 0) return null;
        if (versionDe(archivos[0]) > versionInstalada()) return archivos[0];
        archivos[0].delete();
        return null;
    }

    private long versionDe(File apk) {
        PackageInfo datos = getContext().getPackageManager().getPackageArchiveInfo(apk.getPath(), 0);
        return datos == null ? -1 : PackageInfoCompat.getLongVersionCode(datos);
    }

    private long versionInstalada() {
        try {
            PackageManager paquetes = getContext().getPackageManager();
            return PackageInfoCompat.getLongVersionCode(paquetes.getPackageInfo(getContext().getPackageName(), 0));
        } catch (PackageManager.NameNotFoundException error) {
            return Long.MAX_VALUE;
        }
    }

    private boolean tienePermiso() {
        return (
            Build.VERSION.SDK_INT < Build.VERSION_CODES.O ||
            getContext().getPackageManager().canRequestPackageInstalls()
        );
    }

    private boolean esRedMedida() {
        ConnectivityManager red = (ConnectivityManager) getContext().getSystemService(Context.CONNECTIVITY_SERVICE);
        return red == null || red.isActiveNetworkMetered();
    }

    private boolean esOrigenPermitido(String direccion) {
        if (direccion.startsWith("https://github.com/")) return true;
        boolean depurable = (getContext().getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        return depurable && direccion.startsWith("http://127.0.0.1:");
    }
}
