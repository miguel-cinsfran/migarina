// Abre la app ya compilada en un Chromium sin ventana y falla si no llega a
// mostrar Inicio. Una compilacion pisada por otra tarea termina sin error y
// arma un APK que se queda en blanco.
//
//   node empaque/comprobar-que-abre.mjs CARPETA
import http from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';

const TIPOS = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };
const carpeta = process.argv[2];
if (!carpeta || !existsSync(join(carpeta, 'index.html'))) {
	console.error(`ERROR: no hay una app compilada en ${carpeta}.`);
	process.exit(1);
}

const servidor = http.createServer((pedido, respuesta) => {
	let archivo = join(carpeta, decodeURIComponent(pedido.url.split('?')[0]));
	if (!existsSync(archivo) || statSync(archivo).isDirectory())
		archivo = join(carpeta, 'index.html');
	respuesta.setHeader('content-type', TIPOS[extname(archivo)] ?? 'application/octet-stream');
	respuesta.end(readFileSync(archivo));
});
await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));

const navegador = await chromium.launch();
const pagina = await navegador.newPage();
const errores = [];
pagina.on('pageerror', (error) => errores.push(error.message));
await pagina.goto(`http://127.0.0.1:${servidor.address().port}/`);
const abre = await pagina
	.waitForSelector('h1', { timeout: 30000 })
	.then(() => true)
	.catch(() => false);
await navegador.close();
servidor.close();

if (!abre || errores.length > 0) {
	console.error(`ERROR: la app compilada no abre bien. ${errores.join(' ')}`);
	console.error('Se compila de nuevo, sin otra tarea a la vez sobre esta carpeta.');
	process.exit(1);
}
console.log('La app compilada abre.');
process.exit(0);
