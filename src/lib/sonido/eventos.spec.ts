import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
	EVENTOS_DE_INTERFAZ,
	TEMAS_DE_SONIDO,
	familiaDe,
	rutasDe,
	rutasDeInterfaz,
	rutasDeMiga,
	vibracionDeEvento,
	type Evento,
	type EventoDeInterfaz,
	type EventoDeMiga
} from './eventos';

const eventosNuevos: EventoDeMiga[] = [
	'miga-canasta',
	'miga-harina',
	'miga-cuchara',
	'miga-caja',
	'miga-ovillo',
	'miga-ronroneo',
	'miga-olfatear',
	'miga-festejo',
	'miga-cosquillas',
	'miga-despierta',
	'miga-maullido',
	'miga-lamer',
	'miga-estornudo',
	'miga-cascabel',
	'miga-galleta',
	'miga-dormida'
];

function archivosDeSonido(relativa = ''): string[] {
	const carpeta = join(process.cwd(), 'static', 'sonidos', relativa);
	return readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
		const nombre = relativa ? `${relativa}/${entrada.name}` : entrada.name;
		return entrada.isDirectory() ? archivosDeSonido(nombre) : [nombre];
	});
}

function todasLasRutas(): string[] {
	return [
		...Object.values(rutasDeMiga).flat(),
		...Object.values(rutasDeInterfaz).flatMap((tabla) => Object.values(tabla).flat())
	];
}

describe('tablas de rutas', () => {
	it('los dos temas tienen los 24 eventos de interfaz', () => {
		expect(TEMAS_DE_SONIDO).toEqual(['reposteria', 'papel']);
		expect(EVENTOS_DE_INTERFAZ).toHaveLength(24);
		for (const tema of TEMAS_DE_SONIDO) {
			expect(Object.keys(rutasDeInterfaz[tema]), tema).toEqual([...EVENTOS_DE_INTERFAZ]);
			for (const evento of EVENTOS_DE_INTERFAZ) {
				expect(rutasDeInterfaz[tema][evento].length, `${tema}/${evento}`).toBeGreaterThan(0);
			}
		}
	});

	it('cada ruta de la tabla existe en static/sonidos', () => {
		const rutas = todasLasRutas();
		for (const ruta of rutas) {
			const archivo = ruta.replace('/sonidos/', '');
			expect(existsSync(join(process.cwd(), 'static', 'sonidos', archivo)), ruta).toBe(true);
		}
	});

	it('los mp3 de static/sonidos coinciden con las rutas de las tablas en los dos sentidos', () => {
		const archivos = archivosDeSonido().filter((archivo) => archivo.endsWith('.mp3'));
		const rutas = todasLasRutas().map((ruta) => ruta.replace('/sonidos/', ''));
		expect(new Set(archivos)).toEqual(new Set(rutas));
	});

	it('reposteria tiene 33 archivos distintos', () => {
		const rutas = Object.values(rutasDeInterfaz.reposteria).flat();
		expect(rutas).toHaveLength(33);
		expect(new Set(rutas).size).toBe(33);
	});

	it('en papel los eventos nuevos usan los archivos de otro evento', () => {
		const papel = rutasDeInterfaz.papel;
		const equivalencias: [EventoDeInterfaz, EventoDeInterfaz][] = [
			['volver', 'abrir'],
			['nuevo', 'abrir'],
			['agregado', 'guardado'],
			['cobro', 'guardado'],
			['entregado', 'guardado'],
			['terminado', 'guardado'],
			['duplicado', 'guardado'],
			['marcado', 'guardado'],
			['desmarcado', 'quitado'],
			['paso', 'seccion'],
			['calculado', 'seccion'],
			['cuenta', 'ajuste'],
			['compartido', 'respaldo']
		];
		for (const [evento, original] of equivalencias) {
			expect(papel[evento], evento).toEqual(papel[original]);
		}
	});

	it('rutasDe devuelve las rutas del tema para la interfaz y las de Miga para Miga', () => {
		expect(rutasDe('guardado', 'papel')).toEqual([
			'/sonidos/papel/guardado-1.mp3',
			'/sonidos/papel/guardado-2.mp3'
		]);
		expect(rutasDe('guardado', 'reposteria')).toEqual(rutasDeInterfaz.reposteria.guardado);
		expect(rutasDe('mascota', 'papel')).toEqual(rutasDeMiga.mascota);
		expect(rutasDe('miga-galleta', 'reposteria')).toEqual(rutasDeMiga['miga-galleta']);
	});
});

describe('sonidos de Miga', () => {
	it('cada evento nuevo tiene rutas y todas existen en static/sonidos', () => {
		const archivos = new Set(archivosDeSonido());
		for (const evento of eventosNuevos) {
			expect(rutasDeMiga[evento].length, evento).toBeGreaterThan(0);
		}
		for (const ruta of Object.values(rutasDeMiga).flat()) {
			expect(archivos.has(ruta.replace('/sonidos/', '')), ruta).toBe(true);
		}
	});

	it('miga-dormida tiene seis variantes que existen y no vibra', () => {
		expect(rutasDeMiga['miga-dormida']).toEqual(
			Array.from({ length: 6 }, (_, i) => `/sonidos/miga-dormida-${i + 1}.mp3`)
		);
		expect(familiaDe('miga-dormida')).toBe('miga');
		expect(vibracionDeEvento('miga-dormida')).toBeNull();
	});

	it('miga-saludo tiene dos variantes que existen y no vibra', () => {
		expect(rutasDeMiga['miga-saludo']).toEqual([
			'/sonidos/miga-saludo-1.mp3',
			'/sonidos/miga-saludo-2.mp3'
		]);
		expect(familiaDe('miga-saludo')).toBe('miga');
		expect(vibracionDeEvento('miga-saludo')).toBeNull();
	});

	it.each([
		['mascota', 'miga'],
		['miga-ronroneo', 'miga'],
		['guardado', 'interfaz'],
		['volver', 'interfaz']
	] as const)('familiaDe asigna %s a %s', (evento, familia) => {
		expect(familiaDe(evento)).toBe(familia);
	});
});

describe('temporizador', () => {
	it('usa el sonido de las notificaciones en papel, el de reposteria en reposteria, es de interfaz y vibra doble', () => {
		expect(rutasDe('temporizador', 'papel')).toEqual(['/sonidos/mascota_aviso.mp3']);
		expect(rutasDe('temporizador', 'reposteria')).toEqual([
			'/sonidos/reposteria/temporizador-1.mp3'
		]);
		expect(familiaDe('temporizador')).toBe('interfaz');
		expect(vibracionDeEvento('temporizador')).toBe('doble');
	});
});

describe('vibracionDeEvento', () => {
	it.each([
		['guardado', 'corto'],
		['respaldo', 'corto'],
		['ajuste', 'corto'],
		['mascota', 'corto'],
		['miga-maullido', 'corto'],
		['miga-cosquillas', 'corto'],
		['miga-despierta', 'corto'],
		['miga-festejo', 'corto'],
		['eliminado', 'doble'],
		['quitado', 'doble'],
		['error', 'error'],
		['abrir', null],
		['seccion', null],
		['pregunta', null],
		['cancelar', null],
		['agregado', 'corto'],
		['cobro', 'corto'],
		['entregado', 'corto'],
		['terminado', 'corto'],
		['cuenta', 'corto'],
		['compartido', 'corto'],
		['duplicado', 'corto'],
		['marcado', 'corto'],
		['desmarcado', 'doble'],
		['volver', null],
		['nuevo', null],
		['paso', null],
		['calculado', null],
		['miga-canasta', null],
		['miga-harina', null],
		['miga-cuchara', null],
		['miga-caja', null],
		['miga-ovillo', null],
		['miga-ronroneo', null],
		['miga-olfatear', null],
		['miga-lamer', null],
		['miga-estornudo', null],
		['miga-cascabel', null],
		['miga-galleta', null],
		['miga-dormida', null]
	] as const)('asigna %s a %s', (evento: Evento, tipo) => {
		expect(vibracionDeEvento(evento)).toBe(tipo);
	});
});
