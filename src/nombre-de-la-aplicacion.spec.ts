import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../capacitor.config';
import { M } from '$lib/mensajes/ui';

const RAIZ = process.cwd();
const NOMBRE_VIEJO = 'habbi' + 'recetas';

function leer(ruta: string): string {
	return readFileSync(join(RAIZ, ruta), 'utf-8');
}

function manifiesto(): { name: string; short_name: string; icons: { src: string }[] } {
	return JSON.parse(leer('static/manifest.json'));
}

describe('nombre de la aplicación', () => {
	it('coincide en la configuración, el manifiesto y el título', () => {
		const datos = manifiesto();
		const nombre = config.appName ?? '';
		expect(datos.name).toBe(nombre);
		expect(datos.short_name).toBe(nombre);
		expect(M.comun.tituloDe('X').endsWith(` - ${nombre}`)).toBe(true);
	});

	it('el identificador y el paquete llevan el nombre en minúsculas', () => {
		const nombre = config.appName ?? '';
		const enMinusculas = nombre.toLowerCase();
		expect((config.appId ?? '').endsWith(`.${enMinusculas}`)).toBe(true);
		expect(JSON.parse(leer('package.json')).name).toBe(enMinusculas);
		expect(nombre).toBe(enMinusculas.charAt(0).toUpperCase() + enMinusculas.slice(1));
	});

	it('el icono del aviso del sistema es la silueta de Miga', () => {
		expect(config.plugins?.LocalNotifications?.smallIcon).toBe('ic_stat_miga');
		expect(config.plugins?.LocalNotifications?.iconColor).toBe('#2f5d7c');
	});

	it('todos los iconos del manifiesto existen', () => {
		for (const icono of manifiesto().icons) {
			expect(existsSync(join(RAIZ, 'static', icono.src)), icono.src).toBe(true);
		}
	});

	it('no queda el nombre viejo en los textos ni en la configuración', () => {
		const mensajes = readdirSync(join(RAIZ, 'src', 'lib', 'mensajes'))
			.filter((archivo) => archivo.endsWith('.ts'))
			.map((archivo) => join('src', 'lib', 'mensajes', archivo));
		for (const archivo of [...mensajes, 'static/manifest.json', 'capacitor.config.ts']) {
			expect(leer(archivo).toLowerCase().includes(NOMBRE_VIEJO), archivo).toBe(false);
		}
	});
});
