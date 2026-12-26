import { afterEach, describe, expect, it, vi } from 'vitest';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { CANCIONES, PASO, SOLAPE, proximaCancion, rutaDeTrozo } from './canciones';

function memoriaLocal(inicial: Record<string, string> = {}) {
	const datos = new Map(Object.entries(inicial));
	return {
		getItem: (clave: string) => datos.get(clave) ?? null,
		setItem: (clave: string, valor: string) => {
			datos.set(clave, valor);
		},
		removeItem: (clave: string) => {
			datos.delete(clave);
		},
		datos
	};
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('catálogo de canciones', () => {
	it('las rutas de la tabla coinciden con los .ogg de static/musica en los dos sentidos', () => {
		const archivos = readdirSync(join(process.cwd(), 'static', 'musica')).filter((nombre) =>
			nombre.endsWith('.ogg')
		);
		const rutas = CANCIONES.flatMap((cancion) =>
			Array.from({ length: cancion.trozos }, (_, indice) =>
				rutaDeTrozo(cancion, indice).replace('/musica/', '')
			)
		);
		expect(new Set(archivos)).toEqual(new Set(rutas));
	});

	it('declara las cinco canciones con sus trozos y los tiempos del solape', () => {
		expect(CANCIONES).toEqual([
			{ nombre: 'guarania-c', trozos: 9 },
			{ nombre: 'bossa-a', trozos: 9 },
			{ nombre: 'bolero-trio-1', trozos: 8 },
			{ nombre: 'bolero-trio-2', trozos: 9 },
			{ nombre: 'bolero-filin-2', trozos: 9 }
		]);
		expect(PASO).toBe(24);
		expect(SOLAPE).toBe(0.05);
		expect(rutaDeTrozo(CANCIONES[0], 0)).toBe('/musica/guarania-c-1.ogg');
		expect(rutaDeTrozo(CANCIONES[0], 8)).toBe('/musica/guarania-c-9.ogg');
	});
});

describe('próxima canción', () => {
	it('cinco elecciones seguidas dan las cinco canciones sin repetir', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		const elegidas = Array.from({ length: 5 }, () => proximaCancion(() => 0));
		expect(new Set(elegidas).size).toBe(5);
		expect(new Set(elegidas)).toEqual(new Set(CANCIONES.map((cancion) => cancion.nombre)));
	});

	it('al empezar otra vuelta no sale la última que sonó', () => {
		vi.stubGlobal('localStorage', memoriaLocal());
		const elegidas = Array.from({ length: 6 }, () => proximaCancion(() => 0.99));
		expect(elegidas[5]).not.toBe(elegidas[4]);
		expect(new Set(elegidas.slice(0, 5)).size).toBe(5);
	});

	it('la cuenta sigue leyendo y guardando lo que quedó de la vuelta anterior', () => {
		const memoria = memoriaLocal({
			'musica-pendientes': 'bossa-a,bolero-trio-1',
			'musica-ultima': 'guarania-c'
		});
		vi.stubGlobal('localStorage', memoria);

		expect(proximaCancion(() => 0)).toBe('bossa-a');
		expect(memoria.datos.get('musica-pendientes')).toBe('bolero-trio-1');
		expect(memoria.datos.get('musica-ultima')).toBe('bossa-a');
	});

	it('ignora un nombre guardado que ya no está en las canciones', () => {
		const memoria = memoriaLocal({
			'musica-pendientes': 'fantasma,bossa-a',
			'musica-ultima': 'fantasma'
		});
		vi.stubGlobal('localStorage', memoria);

		expect(proximaCancion(() => 0)).toBe('bossa-a');
		expect(memoria.datos.get('musica-pendientes')).toBe('');
		expect(memoria.datos.get('musica-ultima')).toBe('bossa-a');
	});
});
