# Migarina

Migarina calcula cuánto cuesta producir cada cosa que se vende y a qué precio
venderla. Es una app para Android, en español, para quien vende comida
hecha en casa o revende lo que compra. Se usa igual con lector de pantalla que
sin él.

[Descargar la última versión](https://github.com/miguel-cinsfran/migarina/releases/latest)
· [Novedades](CHANGELOG.md)

## Qué hace

- Calcula el costo de una receta a partir de sus ingredientes, y con él el
  precio de venta y la ganancia por pieza. Cuando cambia el precio de un
  ingrediente, se recalculan las recetas que lo usan.
- Permite usar una receta dentro de otra, como una salsa, y vender una misma
  receta por pieza, por docena o en otras presentaciones.
- Reparte los gastos de una compra, como el pasaje, entre los productos que
  se revenden.
- Lleva los pedidos, con su fecha de entrega, lo cobrado y lo que falta
  cobrar, y avisa de las entregas y los cobros pendientes.
- Suma lo vendido y lo ganado cada mes.
- Comparte por mensaje el presupuesto de un pedido y la lista de precios.
- Arma la lista del mercado con lo que piden los pedidos pendientes.
- Guía la preparación paso a paso, con temporizador.

Los datos se guardan en el teléfono, sin cuentas ni servidor, y se exportan a
un archivo de respaldo. La app se conecta a internet solo para buscar
versiones nuevas, una vez al día. Esa búsqueda se puede desactivar.

## Instalación

Hace falta Android 7 o posterior, y Android 11 para guardar respaldos en el
teléfono. El archivo `.apk` de la última versión se descarga y se abre en él.
Android pide permiso para instalar apps desde el navegador o el
gestor de archivos que se use. Las versiones siguientes se instalan desde la
propia app.

## Cómo está hecha

SvelteKit con Svelte 5 y TypeScript, dentro de Capacitor para Android. Los
datos se guardan en IndexedDB con Dexie, y Zod valida el archivo de respaldo.
La descarga e instalación de versiones nuevas es un plugin propio en Java.

El dinero se guarda como número entero, en la unidad mínima de la moneda. Los
costos no se guardan: se calculan cada vez con los datos de entrada.

## Desde el código

Hace falta Node 22 o posterior.

    npm install
    npm run dev

Para armar el APK hacen falta además el SDK de Android y un JDK 21. En
Windows se usa Git Bash:

    npm run build
    npx cap add android
    npx cap sync android
    bash empaque/compilar-apk.sh

`npx cap add android` se ejecuta solo la primera vez. Sin la clave de firma
del autor se obtiene un APK de prueba, que no actualiza una Migarina ya
instalada.

## Pruebas

    npx playwright install chromium
    npx vitest run
    npm run check
    npm run lint

La primera línea descarga el navegador que usan las pruebas de componentes, y
hace falta una sola vez. Las pruebas cubren los cálculos, los datos y las
pantallas: axe revisa la accesibilidad de cada una, y el contraste de los
colores se comprueba por cálculo.

## Accesibilidad

Estas reglas salieron de probar con TalkBack en teléfonos y en un emulador:

- Los campos numéricos no usan `type="number"`.
- Un botón no se deshabilita para validar. Al pulsarlo, el foco va al primer
  campo con error.
- La barra de secciones no usa `role="tab"`.
- Los avisos esperan a que el foco lleve un segundo quieto. TalkBack descarta
  lo que se escribe mientras lee el elemento que acaba de recibir el foco.
- El doble toque hecho justo después de explorar la pantalla se perdía en la
  WebView. Lo resuelve `empaque/java/MainActivity.java`.

## Estructura

    src/lib/dominio          cálculos, sin pantallas ni base de datos
    src/lib/datos            almacenes, consultas y respaldo
    src/lib/componentes      piezas de interfaz
    src/lib/mensajes         textos de la app
    src/lib/actualizacion    búsqueda e instalación de versiones nuevas
    src/routes               pantallas
    empaque                  armado del APK, ícono y código de Android

## Licencia

GPL-3.0, con las condiciones adicionales de [NOTICE](NOTICE). Ver
[LICENSE](LICENSE). Toda copia conserva los avisos de autoría, y una versión
modificada no se distribuye con el nombre Migarina.

Los sonidos son grabaciones CC0, con su origen en
[static/sonidos/LEEME.md](static/sonidos/LEEME.md). La música se generó con
ACE Music, y su origen está en
[static/musica/LEEME.md](static/musica/LEEME.md). La tipografía es Atkinson
Hyperlegible Next, con licencia OFL.
