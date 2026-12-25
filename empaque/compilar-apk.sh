#!/usr/bin/env bash
#
# Arma el APK, lo firma con la clave propia y deja una copia en el escritorio
# de Windows si corre en WSL.
#
#   bash empaque/compilar-apk.sh [--entrega] [versionName]
#
#   --entrega  la version que se le pasa a otra persona: sin depuracion, no
#              se puede inspeccionar por adb.
#
# Antes: npm run build y npx cap sync android.
#
# Por que existe: el java del sistema en WSL suele ser solo el motor de
# ejecucion, sin compilador, y gradle falla con un mensaje que no se parece a
# su causa. Aca se detecta un JDK de verdad antes de empezar.
set -euo pipefail

cd "$(dirname "$0")/.."
RAIZ="$(pwd)"
# La version sale de package.json leyendolo como texto y no con node: en WSL
# suele no haber node instalado, y la version silenciosa de emergencia se
# colaba dentro del APK como versionName.
leer_version() {
  sed -n 's/.*"version"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' package.json | head -1
}
VARIANTE=debug
while [ "${1:-}" != "" ]; do
  case "$1" in
    --entrega) VARIANTE=release ;;
    -*) echo "ERROR: no conozco la opcion $1." >&2; exit 2 ;;
    *) break ;;
  esac
  shift
done
VERSION="${1:-$(leer_version)}"
[ -z "$VERSION" ] && { echo "ERROR: no pude leer la version de package.json." >&2; exit 1; }

# --- JDK con compilador ---------------------------------------------------
detectar_jdk() {
  if [ -n "${JAVA_HOME:-}" ] && [ -x "$JAVA_HOME/bin/javac" ]; then echo "$JAVA_HOME"; return; fi
  if command -v javac >/dev/null 2>&1; then
    dirname "$(dirname "$(readlink -f "$(command -v javac)")")"; return
  fi
  local c
  for c in "$HOME"/jdks/*/bin/javac "$HOME"/.local/share/jdk/*/bin/javac /usr/lib/jvm/*/bin/javac; do
    [ -x "$c" ] && { dirname "$(dirname "$c")"; return; }
  done
}
JDK="$(detectar_jdk || true)"
if [ -z "${JDK:-}" ]; then
  echo "ERROR: no hay ningun JDK con compilador." >&2
  echo "Se arregla bajando uno a la carpeta del usuario, sin tocar el sistema:" >&2
  echo "  mkdir -p ~/jdks && cd ~/jdks && curl -sL -o jdk.tgz 'https://api.adoptium.net/v3/binary/latest/21/ga/linux/x64/jdk/hotspot/normal/eclipse' && tar -xzf jdk.tgz && rm jdk.tgz" >&2
  exit 1
fi
export JAVA_HOME="$JDK"
echo "JDK: $JAVA_HOME"

# --- SDK de Android -------------------------------------------------------
detectar_sdk() {
  local c
  local windows=""
  [ -n "${LOCALAPPDATA:-}" ] && command -v cygpath >/dev/null 2>&1 && windows="$(cygpath -m "$LOCALAPPDATA")/Android/Sdk"
  for c in "${ANDROID_HOME:-}" "${ANDROID_SDK_ROOT:-}" "$HOME/android-sdk" "$HOME/Android/Sdk" "$windows"; do
    [ -n "$c" ] && [ -d "$c/platform-tools" ] && { echo "$c"; return; }
  done
}
SDK="$(detectar_sdk || true)"
[ -z "${SDK:-}" ] && { echo "ERROR: no encontre el SDK de Android." >&2; exit 1; }
# En local.properties una barra invertida es un escape: la ruta de Windows va
# con barras comunes.
command -v cygpath >/dev/null 2>&1 && SDK="$(cygpath -m "$SDK")"
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"
echo "SDK: $ANDROID_HOME"

# --- clave de firma -------------------------------------------------------
# Con otra clave, Android rechaza la actualizacion y la unica salida es
# desinstalar, que borra los datos. Quien no tiene la clave propia arma igual
# la variante de depuracion, con la firma de prueba que pone gradle.
CLAVES="${MIGARINA_CLAVES:-$HOME/.config/habbirecetas/android}"
command -v cygpath >/dev/null 2>&1 && CLAVES="$(cygpath -m "$CLAVES")"
CLAVE="$CLAVES/habbirecetas-release.keystore"
CON_CLAVE=si
for archivo in "$CLAVE" "$CLAVES/keystore.properties"; do
  [ -f "$archivo" ] || CON_CLAVE=no
done
if [ "$CON_CLAVE" = no ]; then
  [ "$VARIANTE" = release ] && { echo "ERROR: la version de entrega necesita la clave de firma en $CLAVES." >&2; exit 1; }
  echo "AVISO: sin la clave de firma en $CLAVES. Este APK no actualiza una Migarina ya instalada con otra firma." >&2
fi
FIRMADOR="$(ls -d "$SDK"/build-tools/*/lib/apksigner.jar 2>/dev/null | sort -V | tail -1)"
[ -n "$FIRMADOR" ] || { echo "ERROR: el SDK no trae apksigner." >&2; exit 1; }

[ -d "$RAIZ/android" ] || { echo "ERROR: falta android/. Se genera con: npx cap add android" >&2; exit 1; }
# Se abre lo mismo que entra en el APK, no la carpeta build.
if command -v node >/dev/null 2>&1; then
  node "$RAIZ/empaque/comprobar-que-abre.mjs" "$RAIZ/android/app/src/main/assets/public"
else
  echo "AVISO: sin node no se comprueba que la app abra." >&2
fi
# npx cap sync no cambia el identificador de un android/ ya generado, y el APK
# saldria como la aplicacion vieja.
APP_ID="$(sed -n "s/.*appId: '\([^']*\)'.*/\1/p" "$RAIZ/capacitor.config.ts")"
grep -q "applicationId \"$APP_ID\"" "$RAIZ/android/app/build.gradle" || {
  echo "ERROR: android/ no es de $APP_ID. Se borra y se regenera con: npx cap add android" >&2; exit 1; }
RES="$RAIZ/android/app/src/main/res"

# Los avisos piden permiso desde Android 13. USE_EXACT_ALARM hace que el
# temporizador de cocina llegue a la hora justa sin preguntar nada: Google
# Play lo limita a relojes y alarmas, y esta aplicacion no se publica ahi.
# Los tres ultimos son para actualizarse sola: pedir la instalacion, no
# preguntar cuando Android lo permite y saber si la red cobra por datos.
MANIFEST="$RAIZ/android/app/src/main/AndroidManifest.xml"
for permiso in POST_NOTIFICATIONS USE_EXACT_ALARM REQUEST_INSTALL_PACKAGES UPDATE_PACKAGES_WITHOUT_USER_ACTION ACCESS_NETWORK_STATE; do
  if [ -f "$MANIFEST" ] && ! grep -q "android.permission.$permiso\"" "$MANIFEST"; then
    sed -i "0,/<application/s|<application|<uses-permission android:name=\"android.permission.$permiso\" />\n    <application|" "$MANIFEST"
  fi
done
grep -q InstalacionReceiver "$MANIFEST" || sed -i 's|^\( *\)</application>|\1    <receiver android:name=".InstalacionReceiver" android:exported="false" />\n\1</application>|' "$MANIFEST"
grep -q 'InstalacionReceiver" android:exported="false"' "$MANIFEST" || { echo "ERROR: el receptor de la instalacion falta o quedo abierto a otras aplicaciones." >&2; exit 1; }
# Solo en depuracion: probar la actualizacion contra un servidor de esta PC.
mkdir -p "$RAIZ/android/app/src/debug"
echo '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:usesCleartextTraffic="true" /></manifest>' > "$RAIZ/android/app/src/debug/AndroidManifest.xml"

# El plugin resuelve el sonido del canal desde res/raw, sin la extension.
SONIDO="$RES/raw/mascota_aviso.mp3"
mkdir -p "$(dirname "$SONIDO")"
cp -f "$RAIZ/static/sonidos/mascota_aviso.mp3" "$SONIDO"
cp -f "$RAIZ/static/sonidos/miga-maullido-2.mp3" "$RES/raw/aviso_largo.mp3"
cp -f "$RAIZ/static/sonidos/miga-festejo-2.mp3" "$RES/raw/aviso_cerca.mp3"

# El icono lo arma empaque/icono/armar-icono.mjs.
cp -rf "$RAIZ/empaque/icono/res/." "$RES/"
# La pantalla de arranque de fabrica lleva el logo de Capacitor.
ARRANQUE='<item name="windowSplashScreenBackground">@color/ic_launcher_background</item><item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher_foreground</item>'
sed -i "s|<item name=\"android:background\">@drawable/splash</item>|$ARRANQUE|" "$RES/values/styles.xml"
grep -q windowSplashScreenAnimatedIcon "$RES/values/styles.xml" || { echo "ERROR: styles.xml cambio y la pantalla de arranque queda sin Miga." >&2; exit 1; }

# Sin esta actividad se pierde el doble toque hecho enseguida de explorar.
cp -f "$RAIZ"/empaque/java/*.java "$RAIZ/android/app/src/main/java/${APP_ID//.//}/"

echo "sdk.dir=$SDK" > "$RAIZ/android/local.properties"

# --- version en el propio APK --------------------------------------------
GRADLE="$RAIZ/android/app/build.gradle"
# Sale de la version y no de un contador: android/ no se versiona, y al
# regenerarlo el contador volvia a 1 y Android rechazaba la actualizacion.
[[ "$VERSION" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+)$ ]] || { echo "ERROR: la version $VERSION no tiene la forma 1.2.3." >&2; exit 1; }
CODIGO=$((BASH_REMATCH[1] * 1000000 + BASH_REMATCH[2] * 1000 + BASH_REMATCH[3]))
sed -i -E "s/versionCode[[:space:]]+[0-9]+/versionCode $CODIGO/" "$GRADLE"
sed -i -E "s/versionName[[:space:]]+\"[^\"]*\"/versionName \"$VERSION\"/" "$GRADLE"
echo "Version: $VERSION (versionCode $CODIGO)"

# --- construir ------------------------------------------------------------
if [ "$VARIANTE" = release ]; then
  TAREA=assembleRelease
  ARMADO="$RAIZ/android/app/build/outputs/apk/release/app-release-unsigned.apk"
else
  TAREA=assembleDebug
  ARMADO="$RAIZ/android/app/build/outputs/apk/debug/app-debug.apk"
fi
( cd "$RAIZ/android" && ./gradlew --no-daemon "$TAREA" )

# El fuente puede estar bien y el APK salir con otra cosa: se mira lo armado.
if ! unzip -p "$ARMADO" 'classes*.dex' | grep -a avisarFinDeExploracion >/dev/null; then
  echo "ERROR: el APK sale sin el aviso de fin de exploracion." >&2
  exit 1
fi

# --- firmar ---------------------------------------------------------------
APK="$RAIZ/android/app/build/outputs/apk/migarina-$VARIANTE.apk"
if [ "$CON_CLAVE" = si ]; then
  # Por el entorno y no como argumento: los argumentos se ven en la lista de
  # procesos.
  CLAVE_PROPIA="$(sed -n 's/^storePassword=//p' "$CLAVES/keystore.properties" | tr -d '\r')"
  export CLAVE_PROPIA
  PROPIA=(--ks "$CLAVE" --ks-key-alias habbirecetas --ks-pass env:CLAVE_PROPIA --key-pass env:CLAVE_PROPIA)
  "$JAVA_HOME/bin/java" -jar "$FIRMADOR" sign --out "$APK" "${PROPIA[@]}" "$ARMADO"
  unset CLAVE_PROPIA
else
  cp -f "$ARMADO" "$APK"
fi
"$JAVA_HOME/bin/java" -jar "$FIRMADOR" verify --print-certs "$APK" | grep -i 'SHA-256 digest' | head -3
ls -la "$APK"

# --- copia al escritorio de Windows --------------------------------------
if grep -qi microsoft /proc/version 2>/dev/null; then
  CASA="$(wslpath "$(cmd.exe /c 'echo %USERPROFILE%' 2>/dev/null | tr -d '\r')" 2>/dev/null || true)"
  for ESCRITORIO in "$CASA/Desktop" "$CASA/OneDrive/Desktop" "$CASA/OneDrive/Escritorio"; do
    if [ -n "$CASA" ] && [ -d "$ESCRITORIO" ]; then
      cp "$APK" "$ESCRITORIO/migarina-$VERSION.apk"
      echo "Copia en el escritorio: $ESCRITORIO/migarina-$VERSION.apk"
      break
    fi
  done
fi

echo "Listo."
