import { afterEach, describe, expect, it, vi } from 'vitest';
import { rutasDeInterfaz, rutasDeMiga } from './eventos';
import { reproductorDeAudio, type Reproductor } from './reproductor';
import { crearSonido, sonido } from './sonido';

const dobles = vi.hoisted(() => ({ vibrar: vi.fn() }));

vi.mock('../haptica/vibrar', () => ({ vibrar: dobles.vibrar }));

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	dobles.vibrar.mockClear();
	sonido.habilitar(false);
});

function preferencias(guardado: Record<string, string> = {}) {
	const datos = new Map(Object.entries(guardado));
	vi.stubGlobal('localStorage', {
		getItem: (clave: string) => datos.get(clave) ?? null,
		setItem: (clave: string, valor: string) => {
			datos.set(clave, valor);
		}
	});
}

function reproductorFalso() {
	const cargar = vi.fn((ruta: string) => ({ reproducir: vi.fn(async () => undefined), ruta }));
	return { reproductor: { cargar } as Reproductor, cargar };
}

function espiarCargar() {
	const reproducir = vi.fn<(volumen: number, velocidad?: number) => Promise<void>>(
		async () => undefined
	);
	const cargar = vi.spyOn(reproductorDeAudio, 'cargar').mockReturnValue({ reproducir });
	return { cargar, reproducir };
}

const EVENTOS_AL_ABRIR = ['abrir', 'volver', 'seccion', 'ajuste'] as const;

function rutasAlAbrir(tema: keyof typeof rutasDeInterfaz) {
	return [...new Set(EVENTOS_AL_ABRIR.flatMap((evento) => rutasDeInterfaz[tema][evento]))];
}

describe('sonido', () => {
	it('carga y reproduce el evento guardado', () => {
		const { reproductor, cargar } = reproductorFalso();
		const sonido = crearSonido(reproductor, true, () => 0);
		sonido.reproducir('guardado');
		expect(cargar).toHaveBeenCalledWith('/sonidos/reposteria/guardado-1.mp3');
		expect(cargar.mock.results[0].value?.reproducir).toHaveBeenCalled();
	});

	it('no carga si está deshabilitado', () => {
		const { reproductor, cargar } = reproductorFalso();
		crearSonido(reproductor, false).reproducir('guardado');
		expect(cargar).not.toHaveBeenCalled();
	});

	it('carga y reproduce el evento seccion', () => {
		const { reproductor, cargar } = reproductorFalso();
		crearSonido(reproductor, true, () => 0).reproducir('seccion');
		expect(cargar).toHaveBeenCalledWith('/sonidos/reposteria/seccion-1.mp3');
	});

	it('no carga seccion si está deshabilitado', () => {
		const { reproductor, cargar } = reproductorFalso();
		crearSonido(reproductor, false).reproducir('seccion');
		expect(cargar).not.toHaveBeenCalled();
	});

	it('se deshabilita en caliente', () => {
		const { reproductor, cargar } = reproductorFalso();
		const sonido = crearSonido(reproductor, true);
		sonido.habilitar(false);
		sonido.reproducir('guardado');
		expect(cargar).not.toHaveBeenCalled();
	});

	it('tolera un archivo ausente', () => {
		const reproductor: Reproductor = { cargar: () => null };
		expect(() => crearSonido(reproductor, true).reproducir('error')).not.toThrow();
	});

	it('tolera un fallo al reproducir', () => {
		const reproductor: Reproductor = {
			cargar: () => ({ reproducir: () => Promise.reject(new Error('sin archivo')) })
		};
		expect(() => crearSonido(reproductor, true).reproducir('error')).not.toThrow();
	});

	it('despierta los sonidos una sola vez', () => {
		const { reproductor, cargar } = reproductorFalso();
		const sonido = crearSonido(reproductor, true);
		sonido.despertar();
		sonido.despertar();
		expect(cargar).toHaveBeenCalledTimes(rutasAlAbrir('reposteria').length);
	});

	it('no repite la misma variante dos veces seguidas', () => {
		const { reproductor, cargar } = reproductorFalso();
		const sonido = crearSonido(reproductor, true, () => 0);
		sonido.reproducir('guardado');
		sonido.reproducir('guardado');
		expect(cargar).toHaveBeenNthCalledWith(1, '/sonidos/reposteria/guardado-1.mp3');
		expect(cargar).toHaveBeenNthCalledWith(2, '/sonidos/reposteria/guardado-2.mp3');
	});

	it('mascota elige entre dieciséis variantes sin repetirlas seguidas', () => {
		const { reproductor, cargar } = reproductorFalso();
		const sonido = crearSonido(reproductor, true, () => 0);
		expect(rutasDeMiga.mascota).toHaveLength(16);
		expect(rutasDeMiga.mascota[0]).toBe('/sonidos/mascota-1.mp3');
		expect(rutasDeMiga.mascota[15]).toBe('/sonidos/mascota-16.mp3');
		sonido.reproducir('mascota');
		sonido.reproducir('mascota');
		expect(cargar).toHaveBeenNthCalledWith(1, '/sonidos/mascota-1.mp3');
		expect(cargar).toHaveBeenNthCalledWith(2, '/sonidos/mascota-2.mp3');
	});

	it('da la vuelta a la primera variante al final', () => {
		const { reproductor, cargar } = reproductorFalso();
		const sonido = crearSonido(reproductor, true, () => 0.99);
		sonido.reproducir('guardado');
		sonido.reproducir('guardado');
		expect(cargar).toHaveBeenNthCalledWith(1, '/sonidos/reposteria/guardado-3.mp3');
		expect(cargar).toHaveBeenNthCalledWith(2, '/sonidos/reposteria/guardado-1.mp3');
	});

	it('repite la única variante de pregunta', () => {
		const { reproductor, cargar } = reproductorFalso();
		const sonido = crearSonido(reproductor, true, () => 0.99);
		sonido.reproducir('pregunta');
		sonido.reproducir('pregunta');
		expect(cargar).toHaveBeenCalledTimes(1);
		expect(cargar).toHaveBeenCalledWith('/sonidos/reposteria/pregunta-1.mp3');
		expect(cargar.mock.results[0].value?.reproducir).toHaveBeenCalledTimes(2);
	});

	it('despertar carga solo las siete rutas de moverse por la app y ninguna de Miga', () => {
		const { reproductor, cargar } = reproductorFalso();
		crearSonido(reproductor, true).despertar();
		const esperadas = rutasAlAbrir('reposteria');
		expect(esperadas).toHaveLength(7);
		expect(cargar.mock.calls.map(([ruta]) => ruta)).toEqual(esperadas);
		for (const ruta of Object.values(rutasDeMiga).flat()) {
			expect(cargar).not.toHaveBeenCalledWith(ruta);
		}
	});

	it('despertar carga cada ruta una sola vez en papel', () => {
		const esperadas = rutasAlAbrir('papel');
		expect(esperadas).toHaveLength(new Set(esperadas).size);
		preferencias({ 'tema-sonidos': 'papel' });
		const { reproductor, cargar } = reproductorFalso();
		crearSonido(reproductor, true).despertar();
		expect(cargar.mock.calls.map(([ruta]) => ruta)).toEqual(esperadas);
	});

	it('un evento fuera de la lista se carga la primera vez que suena', () => {
		const { reproductor, cargar } = reproductorFalso();
		const instancia = crearSonido(reproductor, true, () => 0);
		instancia.despertar();
		instancia.reproducir('pregunta');
		instancia.reproducir('pregunta');
		expect(cargar).toHaveBeenCalledTimes(8);
		expect(cargar).toHaveBeenLastCalledWith('/sonidos/reposteria/pregunta-1.mp3');
		expect(cargar.mock.results.at(-1)?.value?.reproducir).toHaveBeenCalledTimes(2);
	});
});

describe('tema de sonidos', () => {
	it('sin nada guardado carga reposteria y con tema-sonidos en papel carga papel', () => {
		preferencias();
		const primero = reproductorFalso();
		crearSonido(primero.reproductor, true, () => 0).reproducir('guardado');
		expect(primero.cargar).toHaveBeenCalledWith('/sonidos/reposteria/guardado-1.mp3');

		preferencias({ 'tema-sonidos': 'papel' });
		const segundo = reproductorFalso();
		crearSonido(segundo.reproductor, true, () => 0).reproducir('guardado');
		expect(segundo.cargar).toHaveBeenCalledWith('/sonidos/papel/guardado-1.mp3');
	});

	it('cambiar la preferencia entre dos reproducciones cambia la carpeta de la segunda', () => {
		preferencias();
		const { reproductor, cargar } = reproductorFalso();
		const instancia = crearSonido(reproductor, true, () => 0);
		instancia.reproducir('pregunta');
		expect(cargar).toHaveBeenLastCalledWith('/sonidos/reposteria/pregunta-1.mp3');
		preferencias({ 'tema-sonidos': 'papel' });
		instancia.reproducir('pregunta');
		expect(cargar).toHaveBeenLastCalledWith('/sonidos/papel/pregunta-1.mp3');
	});

	it('despertar no carga el otro tema y tras cambiar de tema carga los que faltan', () => {
		preferencias({ 'tema-sonidos': 'papel' });
		const { reproductor, cargar } = reproductorFalso();
		const instancia = crearSonido(reproductor, true);
		instancia.despertar();
		const cargados = new Set(cargar.mock.calls.map(([ruta]) => ruta));
		const esperadosPapel = new Set(rutasAlAbrir('papel'));
		expect(cargados).toEqual(esperadosPapel);
		expect(cargados.has('/sonidos/reposteria/guardado-1.mp3')).toBe(false);

		instancia.despertar();
		expect(cargar).toHaveBeenCalledTimes(esperadosPapel.size);

		preferencias({ 'tema-sonidos': 'reposteria' });
		instancia.despertar();
		const nuevos = cargar.mock.calls.slice(esperadosPapel.size).map(([ruta]) => ruta);
		expect(nuevos).toEqual(rutasAlAbrir('reposteria'));
	});
});

describe('sonidos de Miga', () => {
	it('sin mostrar a Miga no suena miga-festejo, pero sí la muestra y un sonido de la interfaz', () => {
		preferencias({ 'mostrar-miga': '0', 'miga-sonidos': '1' });
		const { reproductor, cargar } = reproductorFalso();
		const instancia = crearSonido(reproductor, true, () => 0);
		instancia.reproducir('miga-festejo');
		instancia.muestra('mascota');
		instancia.reproducir('guardado');
		expect(cargar.mock.calls.map(([ruta]) => ruta)).toEqual([
			'/sonidos/mascota-1.mp3',
			'/sonidos/reposteria/guardado-1.mp3'
		]);
	});

	it('con la interfaz apagada suena mascota si Miga está activa y no guardado', () => {
		preferencias({ 'miga-sonidos': '1' });
		const { reproductor, cargar } = reproductorFalso();
		const instancia = crearSonido(reproductor, false, () => 0);
		instancia.reproducir('mascota');
		instancia.reproducir('guardado');
		expect(cargar).toHaveBeenCalledTimes(1);
		expect(cargar).toHaveBeenCalledWith('/sonidos/mascota-1.mp3');
	});

	it('con Miga apagada no suena mascota y sí guardado', () => {
		preferencias({ 'miga-sonidos': '0' });
		const { reproductor, cargar } = reproductorFalso();
		const instancia = crearSonido(reproductor, true, () => 0);
		instancia.reproducir('mascota');
		instancia.reproducir('guardado');
		expect(cargar).toHaveBeenCalledTimes(1);
		expect(cargar).toHaveBeenCalledWith('/sonidos/reposteria/guardado-1.mp3');
	});

	it('usa el volumen de cada familia guardado en localStorage', () => {
		preferencias({
			'volumen-efectos': '0.4',
			'miga-volumen': '0.7',
			'miga-sonidos': '1'
		});
		const { reproductor, cargar } = reproductorFalso();
		const instancia = crearSonido(reproductor, true, () => 0);
		instancia.reproducir('guardado');
		instancia.reproducir('mascota');
		expect(cargar.mock.results[0].value?.reproducir).toHaveBeenCalledWith(0.4, 1);
		expect(cargar.mock.results[1].value?.reproducir).toHaveBeenCalledWith(0.7, 0.92);
	});

	it('varía el tono de Miga con azar y deja la interfaz siempre en velocidad 1', () => {
		const velocidades: number[] = [];
		const reproductor: Reproductor = {
			cargar: () => ({
				reproducir: async (_volumen, velocidad) => {
					velocidades.push(velocidad ?? 1);
				}
			})
		};
		crearSonido(reproductor, true, () => 0.5).reproducir('mascota');
		crearSonido(reproductor, true, () => 0.5).reproducir('guardado');
		crearSonido(reproductor, true, () => 0).reproducir('miga-ronroneo');
		crearSonido(reproductor, true, () => 0).reproducir('guardado');
		expect(velocidades).toEqual([1, 1, 0.92, 1]);
	});

	it('muestra suena con los interruptores apagados y no vibra', () => {
		preferencias({
			'volumen-efectos': '0.4',
			'miga-volumen': '0.7',
			'miga-sonidos': '0'
		});
		const { reproducir } = espiarCargar();
		sonido.habilitar(false);
		sonido.muestra('seccion');
		sonido.muestra('mascota');
		expect(reproducir.mock.calls.map(([volumen]) => volumen)).toEqual([0.4, 0.7]);
		expect(reproducir).toHaveBeenCalledTimes(2);
		expect(dobles.vibrar).not.toHaveBeenCalled();
	});

	it('miga-ronroneo no vibra y miga-festejo vibra corto', () => {
		preferencias({ 'miga-sonidos': '1' });
		espiarCargar();
		sonido.habilitar(false);
		sonido.reproducir('miga-ronroneo');
		expect(dobles.vibrar).not.toHaveBeenCalled();
		sonido.reproducir('miga-festejo');
		expect(dobles.vibrar).toHaveBeenCalledWith('corto');
	});

	it('escuchar reproduce la ruta con volumen de Miga y velocidad normal aunque todo esté apagado', () => {
		preferencias({
			'miga-sonidos': '0',
			'volumen-efectos': '0.2',
			'miga-volumen': '0.8'
		});
		const { cargar, reproducir } = espiarCargar();
		sonido.habilitar(false);
		sonido.escuchar('/sonidos/miga-maullido-2.mp3');
		expect(cargar).toHaveBeenCalledExactlyOnceWith('/sonidos/miga-maullido-2.mp3');
		expect(reproducir).toHaveBeenCalledExactlyOnceWith(0.8, 1);
		expect(dobles.vibrar).not.toHaveBeenCalled();
	});
});

describe('vibración del sonido', () => {
	it('llama al cuarto argumento al reproducir con sonido activo', () => {
		const { reproductor } = reproductorFalso();
		const alReproducir = vi.fn();
		crearSonido(reproductor, true, () => 0, alReproducir).reproducir('guardado');
		expect(alReproducir).toHaveBeenCalledWith('guardado');
	});

	it('no llama al cuarto argumento con el sonido deshabilitado', () => {
		const { reproductor } = reproductorFalso();
		const alReproducir = vi.fn();
		const instancia = crearSonido(reproductor, true, () => 0, alReproducir);
		instancia.habilitar(false);
		instancia.reproducir('guardado');
		expect(alReproducir).not.toHaveBeenCalled();
	});

	it('llama al cuarto argumento aunque falte el archivo', () => {
		const alReproducir = vi.fn();
		crearSonido({ cargar: () => null }, true, () => 0, alReproducir).reproducir('guardado');
		expect(alReproducir).toHaveBeenCalledWith('guardado');
	});

	it('llama al cuarto argumento aunque falle la reproducción', () => {
		const alReproducir = vi.fn();
		const reproductor: Reproductor = {
			cargar: () => ({ reproducir: () => Promise.reject(new Error('sin archivo')) })
		};
		crearSonido(reproductor, true, () => 0, alReproducir).reproducir('guardado');
		expect(alReproducir).toHaveBeenCalledWith('guardado');
	});

	it('vibra con el sonido exportado solo si el sonido está activo', () => {
		espiarCargar();
		sonido.habilitar(true);
		sonido.reproducir('guardado');
		expect(dobles.vibrar).toHaveBeenCalledWith('corto');
		dobles.vibrar.mockClear();
		sonido.habilitar(false);
		sonido.reproducir('guardado');
		expect(dobles.vibrar).not.toHaveBeenCalled();
	});
});
