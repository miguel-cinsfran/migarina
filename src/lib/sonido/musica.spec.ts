import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { crearMusica } from './musica';
import { suenaOtraApp } from './otra-app';

vi.mock('./otra-app', () => ({ suenaOtraApp: vi.fn(() => Promise.resolve(false)) }));

interface ParametroFalso {
	value: number;
	cancelScheduledValues: ReturnType<typeof vi.fn>;
	setValueAtTime: ReturnType<typeof vi.fn>;
	linearRampToValueAtTime: ReturnType<typeof vi.fn>;
}

interface GananciaFalsa {
	gain: ParametroFalso;
	connect: ReturnType<typeof vi.fn>;
}

interface FuenteFalsa {
	buffer: { duration: number; ruta: string } | null;
	connect: ReturnType<typeof vi.fn>;
	start: ReturnType<typeof vi.fn>;
	stop: ReturnType<typeof vi.fn>;
	onended: (() => void) | null;
}

interface ContextoFalso {
	state: AudioContextState;
	currentTime: number;
	destination: object;
	createGain: ReturnType<typeof vi.fn>;
	createBufferSource: ReturnType<typeof vi.fn>;
	decodeAudioData: ReturnType<typeof vi.fn>;
	resume: ReturnType<typeof vi.fn>;
	suspend: ReturnType<typeof vi.fn>;
}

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

function parametroFalso(valor = 1): ParametroFalso {
	const parametro: ParametroFalso = {
		value: valor,
		cancelScheduledValues: vi.fn(),
		setValueAtTime: vi.fn((nuevo: number) => {
			parametro.value = nuevo;
		}),
		linearRampToValueAtTime: vi.fn((nuevo: number) => {
			parametro.value = nuevo;
		})
	};
	return parametro;
}

interface Opciones {
	estado?: AudioContextState;
	duracionDe?: (ruta: string) => number;
	okDe?: (ruta: string) => boolean;
	azar?: () => number;
	ahora?: () => number;
	alSaludar?: () => void;
	resume?: (contexto: ContextoFalso) => void | Promise<void>;
	suenaOtraApp?: () => Promise<boolean>;
}

function montar(opciones: Opciones = {}) {
	const fuentes: FuenteFalsa[] = [];
	const ganancias: GananciaFalsa[] = [];
	const controles = new Map<string, { promesa: Promise<void>; resolver: () => void }>();
	const contexto: ContextoFalso = {
		state: opciones.estado ?? 'running',
		currentTime: 0,
		destination: {},
		createGain: vi.fn(() => {
			const ganancia: GananciaFalsa = { gain: parametroFalso(), connect: vi.fn() };
			ganancias.push(ganancia);
			return ganancia;
		}),
		createBufferSource: vi.fn(() => {
			const fuente: FuenteFalsa = {
				buffer: null,
				connect: vi.fn(),
				start: vi.fn(),
				stop: vi.fn(),
				onended: null
			};
			fuentes.push(fuente);
			return fuente;
		}),
		decodeAudioData: vi.fn(async (datos: { duration?: number; ruta?: string }) => ({
			duration: datos.duration ?? 1,
			ruta: datos.ruta ?? ''
		})),
		resume: vi.fn(async () => {
			if (opciones.resume) await opciones.resume(contexto);
			else contexto.state = 'running';
		}),
		suspend: vi.fn(async () => {
			contexto.state = 'suspended';
		})
	};
	const traer = vi.fn(async (ruta: string) => {
		const control = controles.get(ruta);
		if (control) await control.promesa;
		const ok = opciones.okDe ? opciones.okDe(ruta) : true;
		return {
			ok,
			arrayBuffer: async () =>
				({
					duration: opciones.duracionDe
						? opciones.duracionDe(ruta)
						: ruta.includes('miga-saludo')
							? 4
							: 24.05,
					ruta
				}) as unknown as ArrayBuffer
		};
	});
	const crearContexto = vi.fn(() => contexto as unknown as AudioContext);
	const alSaludar = vi.fn(opciones.alSaludar ?? (() => undefined));
	const suenaOtraApp = vi.fn(opciones.suenaOtraApp ?? (() => Promise.resolve(false)));
	const musica = crearMusica({
		crearContexto,
		traer,
		azar: opciones.azar ?? (() => 0),
		ahora: opciones.ahora ?? (() => Date.now()),
		alSaludar,
		suenaOtraApp
	});

	function retardar(ruta: string): () => void {
		let resolver!: () => void;
		const promesa = new Promise<void>((listo) => {
			resolver = listo;
		});
		controles.set(ruta, { promesa, resolver });
		return () => {
			controles.delete(ruta);
			resolver();
		};
	}

	function encendido(): GananciaFalsa {
		const ganancia = ganancias.find((g) =>
			g.connect.mock.calls.some(([destino]) => destino === contexto.destination)
		);
		expect(ganancia).toBeDefined();
		return ganancia!;
	}

	function gananciaDe(fuente: FuenteFalsa): GananciaFalsa {
		const ganancia = ganancias.find((g) =>
			fuente.connect.mock.calls.some(([destino]) => destino === g)
		);
		expect(ganancia).toBeDefined();
		return ganancia!;
	}

	function rutaDe(fuente: FuenteFalsa): string {
		return fuente.buffer?.ruta ?? '';
	}

	return {
		contexto,
		fuentes,
		ganancias,
		traer,
		crearContexto,
		alSaludar,
		suenaOtraApp,
		musica,
		retardar,
		encendido,
		gananciaDe,
		rutaDe
	};
}

async function dejarCorrer(): Promise<void> {
	for (let i = 0; i < 40; i++) await Promise.resolve();
}

function ventanaFalsa() {
	const oyentes = new Map<string, Set<(evento: Event) => void>>();
	return {
		addEventListener: vi.fn((tipo: string, oyente: (evento: Event) => void) => {
			if (!oyentes.has(tipo)) oyentes.set(tipo, new Set());
			oyentes.get(tipo)!.add(oyente);
		}),
		removeEventListener: vi.fn((tipo: string, oyente: (evento: Event) => void) => {
			oyentes.get(tipo)?.delete(oyente);
		}),
		disparar(tipo: string) {
			for (const oyente of [...(oyentes.get(tipo) ?? [])]) oyente(new Event(tipo));
		}
	};
}

let memoria: ReturnType<typeof memoriaLocal>;

beforeEach(() => {
	memoria = memoriaLocal();
	vi.stubGlobal('localStorage', memoria);
});

afterEach(() => {
	if (vi.isFakeTimers()) {
		vi.clearAllTimers();
		vi.useRealTimers();
	}
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

describe('abrir con saludo de Miga', () => {
	it('con un saludo de 4 segundos lo pone en 0,05 y la canción 1 segundo después', async () => {
		memoria.datos.set('miga-volumen', '0.6');
		const entorno = montar({ duracionDe: (ruta) => (ruta.includes('miga-saludo') ? 4 : 24.05) });

		entorno.musica.abrir();
		expect(entorno.traer).toHaveBeenCalledExactlyOnceWith('/sonidos/miga-saludo-1.mp3');
		await dejarCorrer();
		expect(entorno.traer.mock.calls.map(([ruta]) => ruta)).toContain('/sonidos/miga-saludo-1.mp3');
		expect(entorno.traer.mock.calls.map(([ruta]) => ruta)).toContain('/musica/guarania-c-1.ogg');

		const saludo = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('miga-saludo'));
		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		expect(saludo?.start).toHaveBeenCalledExactlyOnceWith(0.05);
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(1.05);
		expect(entorno.alSaludar).toHaveBeenCalledOnce();

		const gananciaSaludo = entorno.gananciaDe(saludo!);
		expect(gananciaSaludo.gain.value).toBe(0.6);
		expect(gananciaSaludo.connect).toHaveBeenCalledWith(entorno.encendido());
	});

	it('con un saludo de 1 segundo el saludo y la canción empiezan juntos', async () => {
		const entorno = montar({ duracionDe: (ruta) => (ruta.includes('miga-saludo') ? 1 : 24.05) });

		entorno.musica.abrir();
		await dejarCorrer();

		const saludo = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('miga-saludo'));
		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		expect(saludo?.start).toHaveBeenCalledExactlyOnceWith(0.05);
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(0.05);
	});

	it('si el saludo no carga la canción empieza sola en 0,05 y no avisa', async () => {
		const entorno = montar({ okDe: (ruta) => !ruta.includes('miga-saludo') });

		entorno.musica.abrir();
		await dejarCorrer();

		expect(entorno.fuentes.some((fuente) => entorno.rutaDe(fuente).includes('miga-saludo'))).toBe(
			false
		);
		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(0.05);
		expect(entorno.alSaludar).not.toHaveBeenCalled();
	});
});

describe('cuándo hay saludo', () => {
	it.each([
		['sonidos de Miga apagados', 'miga-sonidos', '0'],
		['Miga sin mostrar', 'mostrar-miga', '0']
	])('con %s no hay saludo y la canción empieza sola', async (_caso, clave, valor) => {
		memoria.datos.set(clave, valor);
		const entorno = montar();

		entorno.musica.abrir();
		expect(entorno.traer).not.toHaveBeenCalled();
		await dejarCorrer();
		expect(entorno.traer.mock.calls[0]).toEqual(['/musica/guarania-c-1.ogg']);

		expect(entorno.traer.mock.calls.some(([ruta]) => String(ruta).includes('miga-saludo'))).toBe(
			false
		);
		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(0.05);
		expect(entorno.alSaludar).not.toHaveBeenCalled();
	});
});

describe('música desactivada', () => {
	it('no crea contexto, no descarga nada y no avisa', async () => {
		memoria.datos.set('musica-activada', '0');
		const entorno = montar();

		entorno.musica.abrir();
		await dejarCorrer();

		expect(entorno.crearContexto).not.toHaveBeenCalled();
		expect(entorno.traer).not.toHaveBeenCalled();
		expect(entorno.fuentes).toHaveLength(0);
		expect(entorno.alSaludar).not.toHaveBeenCalled();
	});
});

describe('encadenado de trozos', () => {
	it('programa los trozos con solape, pide el tercero al terminar el primero y pasa a otra canción tras un segundo', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const entorno = montar();

		entorno.musica.abrir();
		await dejarCorrer();

		expect(entorno.traer.mock.calls.map(([ruta]) => ruta)).toEqual([
			'/musica/guarania-c-1.ogg',
			'/musica/guarania-c-2.ogg'
		]);
		expect(entorno.fuentes).toHaveLength(2);
		expect(entorno.fuentes[0].start).toHaveBeenCalledExactlyOnceWith(0.05);
		expect(entorno.fuentes[1].start).toHaveBeenCalledExactlyOnceWith(24.05);

		const primera = entorno.gananciaDe(entorno.fuentes[0]);
		const segunda = entorno.gananciaDe(entorno.fuentes[1]);
		expect(primera.gain.linearRampToValueAtTime.mock.calls).toEqual([[0, 24.1]]);
		expect(segunda.gain.setValueAtTime.mock.calls).toEqual([[0, 24.05]]);
		expect(segunda.gain.linearRampToValueAtTime.mock.calls).toEqual([[1, 24.1]]);

		entorno.fuentes[0].onended?.();
		await dejarCorrer();

		expect(entorno.traer.mock.calls.map(([ruta]) => ruta)).toContain('/musica/guarania-c-3.ogg');
		expect(entorno.fuentes).toHaveLength(3);
		expect(entorno.fuentes[2].start).toHaveBeenCalledExactlyOnceWith(48.05);
		expect(entorno.fuentes[0].buffer).toBeNull();

		for (let indice = 1; indice < 8; indice++) {
			entorno.fuentes[indice].onended?.();
			await dejarCorrer();
		}

		// El último trozo todavía suena y la canción siguiente ya está lista, sola.
		const pedidas = entorno.traer.mock.calls.map(([ruta]) => ruta);
		expect(pedidas).toContain('/musica/bossa-a-1.ogg');
		expect(pedidas).not.toContain('/musica/bossa-a-2.ogg');
		const siguiente = entorno.fuentes.find(
			(fuente) => entorno.rutaDe(fuente) === '/musica/bossa-a-1.ogg'
		);
		expect(siguiente).toBeDefined();
		expect(siguiente!.start.mock.calls[0][0]).toBeCloseTo(217.1, 5);
		const gananciaSiguiente = entorno.gananciaDe(siguiente!);
		expect(gananciaSiguiente.gain.setValueAtTime).not.toHaveBeenCalledWith(0, 217.1);
		for (const [, cuando] of gananciaSiguiente.gain.linearRampToValueAtTime.mock.calls) {
			expect(Number(cuando)).not.toBeCloseTo(217.15, 3);
		}
	});

	it('un trozo que llega tarde empieza en el momento actual y los siguientes cuentan desde ahí', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const entorno = montar();
		const liberar = entorno.retardar('/musica/guarania-c-2.ogg');

		entorno.musica.abrir();
		await dejarCorrer();
		expect(entorno.fuentes).toHaveLength(1);

		entorno.contexto.currentTime = 30;
		liberar();
		await dejarCorrer();

		expect(entorno.fuentes).toHaveLength(2);
		expect(entorno.fuentes[1].start).toHaveBeenCalledExactlyOnceWith(30.05);

		entorno.fuentes[0].onended?.();
		await dejarCorrer();

		expect(entorno.fuentes).toHaveLength(3);
		expect(entorno.fuentes[2].start).toHaveBeenCalledExactlyOnceWith(54.05);
	});
});

describe('segundo plano', () => {
	it('pausar baja el encendido en 0,25 s y suspende el contexto a los 300 ms', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const entorno = montar();
		entorno.musica.abrir();
		await dejarCorrer();
		entorno.contexto.currentTime = 5;
		vi.useFakeTimers();

		entorno.musica.pausar();

		expect(entorno.encendido().gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 5.25);
		await vi.advanceTimersByTimeAsync(299);
		expect(entorno.contexto.suspend).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		expect(entorno.contexto.suspend).toHaveBeenCalledOnce();
	});

	it('volver dentro de los 300 ms cancela la suspensión pendiente y sube en 0,8 s', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const llamadas: number[] = [];
		const entorno = montar({ ahora: () => llamadas.at(-1) ?? 0 });
		llamadas.push(1000);
		entorno.musica.abrir();
		await dejarCorrer();
		entorno.contexto.currentTime = 5;
		vi.useFakeTimers();

		entorno.musica.pausar();
		await vi.advanceTimersByTimeAsync(100);
		llamadas.push(11_000);
		entorno.musica.volver();
		await dejarCorrer();
		await vi.advanceTimersByTimeAsync(500);

		expect(entorno.contexto.suspend).not.toHaveBeenCalled();
		expect(entorno.encendido().gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(1, 5.8);
		expect(entorno.traer).toHaveBeenCalledTimes(2);
	});

	it('volver después de suspendida la reanuda sin pedir otra canción', async () => {
		memoria.datos.set('mostrar-miga', '0');
		let reloj = 1000;
		const entorno = montar({ ahora: () => reloj });
		entorno.musica.abrir();
		await dejarCorrer();
		entorno.contexto.currentTime = 5;
		vi.useFakeTimers();

		entorno.musica.pausar();
		await vi.advanceTimersByTimeAsync(300);
		expect(entorno.contexto.suspend).toHaveBeenCalledOnce();
		reloj += 10_000;
		entorno.musica.volver();
		await dejarCorrer();

		expect(entorno.contexto.resume).toHaveBeenCalledOnce();
		expect(entorno.encendido().gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(1, 5.8);
		expect(entorno.traer).toHaveBeenCalledTimes(2);
	});

	it('volver a los 30 minutos detiene todo y abre con saludo y canción nueva', async () => {
		let reloj = 1000;
		const entorno = montar({ ahora: () => reloj });
		entorno.musica.abrir();
		await dejarCorrer();
		expect(entorno.alSaludar).toHaveBeenCalledOnce();
		entorno.alSaludar.mockClear();
		vi.useFakeTimers();

		entorno.musica.pausar();
		await vi.advanceTimersByTimeAsync(300);
		reloj += 30 * 60 * 1000;
		entorno.musica.volver();
		await dejarCorrer();

		expect(entorno.fuentes[0].stop).toHaveBeenCalled();
		expect(entorno.traer.mock.calls.map(([ruta]) => ruta)).toContain('/musica/bossa-a-1.ogg');
		expect(entorno.alSaludar).toHaveBeenCalledOnce();
		const nueva = entorno.fuentes.find(
			(fuente) => entorno.rutaDe(fuente) === '/musica/bossa-a-1.ogg'
		);
		expect(nueva).toBeDefined();
		expect(nueva!.start).toHaveBeenCalledExactlyOnceWith(1.05);
	});

	it('volver sin haber abierto abre la música y sin pausa no hace nada', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const sinAbrir = montar();
		sinAbrir.musica.volver();
		await dejarCorrer();
		expect(sinAbrir.crearContexto).toHaveBeenCalledOnce();
		expect(sinAbrir.fuentes[0]?.start).toHaveBeenCalledExactlyOnceWith(0.05);

		const abierto = montar();
		abierto.musica.abrir();
		await dejarCorrer();
		abierto.contexto.resume.mockClear();
		abierto.contexto.suspend.mockClear();
		abierto.musica.volver();
		await dejarCorrer();
		expect(abierto.contexto.resume).not.toHaveBeenCalled();
		expect(abierto.contexto.suspend).not.toHaveBeenCalled();
	});
});

describe('interruptor de música', () => {
	it('apagarlo baja el encendido en 0,4 s y después detiene las fuentes y suspende', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const entorno = montar();
		entorno.musica.abrir();
		await dejarCorrer();
		entorno.contexto.currentTime = 5;
		vi.useFakeTimers();

		entorno.musica.activar(false);

		expect(memoria.datos.get(AJUSTES.musica.activada.clave)).toBe('0');
		expect(entorno.encendido().gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, 5.4);
		expect(entorno.fuentes[0].stop).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(399);
		expect(entorno.fuentes[0].stop).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		expect(entorno.fuentes[0].stop).toHaveBeenCalled();
		expect(entorno.fuentes[0].buffer).toBeNull();
		expect(entorno.contexto.suspend).toHaveBeenCalledOnce();
	});

	it('encenderlo empieza una canción sin saludo', async () => {
		memoria.datos.set('musica-activada', '0');
		const entorno = montar();

		entorno.musica.activar(true);
		expect(memoria.datos.get(AJUSTES.musica.activada.clave)).toBe('1');
		expect(entorno.traer).toHaveBeenCalledExactlyOnceWith('/musica/guarania-c-1.ogg');
		await dejarCorrer();

		expect(entorno.traer.mock.calls.some(([ruta]) => String(ruta).includes('miga-saludo'))).toBe(
			false
		);
		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(0.05);
		expect(entorno.alSaludar).not.toHaveBeenCalled();
	});

	it('encenderlo mientras se está apagando descarta el apagado pendiente y empieza otra canción', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const entorno = montar();
		entorno.musica.abrir();
		await dejarCorrer();
		vi.useFakeTimers();
		entorno.musica.activar(false);
		await vi.advanceTimersByTimeAsync(100);

		entorno.musica.activar(true);
		await dejarCorrer();
		await vi.advanceTimersByTimeAsync(500);

		expect(memoria.datos.get(AJUSTES.musica.activada.clave)).toBe('1');
		expect(entorno.contexto.suspend).not.toHaveBeenCalled();
		const nueva = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('bossa-a'));
		expect(nueva).toBeDefined();
		expect(nueva!.stop).not.toHaveBeenCalled();
	});

	it('apagar mientras carga no deja nada sonando', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const entorno = montar();
		const liberar = entorno.retardar('/musica/guarania-c-1.ogg');
		entorno.musica.abrir();

		entorno.musica.activar(false);
		liberar();
		await dejarCorrer();
		expect(entorno.fuentes.every((fuente) => fuente.start.mock.calls.length === 0)).toBe(true);
		expect(entorno.fuentes).toHaveLength(0);
	});

	it('el volumen se guarda y cambia en vivo en 0,05 s', async () => {
		const entorno = montar();
		entorno.musica.cambiarVolumen(0.3);
		expect(memoria.datos.get(AJUSTES.musica.volumen.clave)).toBe('0.3');
		expect(entorno.crearContexto).not.toHaveBeenCalled();
	});

	it('cambiar el volumen con música lleva la ganancia al valor nuevo en 0,05 s', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const entorno = montar();
		entorno.musica.abrir();
		await dejarCorrer();
		entorno.contexto.currentTime = 2;
		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		const volumen = entorno.gananciaDe(cancion!).connect.mock.calls[0][0] as GananciaFalsa;
		expect(volumen.gain.value).toBe(0.15);

		entorno.musica.cambiarVolumen(0.5);

		expect(memoria.datos.get(AJUSTES.musica.volumen.clave)).toBe('0.5');
		expect(volumen.gain.cancelScheduledValues).toHaveBeenLastCalledWith(2);
		expect(volumen.gain.setValueAtTime).toHaveBeenLastCalledWith(0.15, 2);
		expect(volumen.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0.5, 2.05);
	});
});

describe('política de reproducción', () => {
	it('si el navegador deja el contexto suspendido lo reanuda con el primer toque o tecla y quita los dos oyentes', async () => {
		const ventana = ventanaFalsa();
		vi.stubGlobal('window', ventana);
		let intentos = 0;
		const entorno = montar({
			estado: 'suspended',
			resume: async (contexto) => {
				intentos += 1;
				if (intentos >= 2) contexto.state = 'running';
			}
		});

		entorno.musica.abrir();
		await dejarCorrer();

		expect(entorno.alSaludar).not.toHaveBeenCalled();
		expect(ventana.addEventListener).toHaveBeenCalledWith('pointerup', expect.any(Function));
		expect(ventana.addEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(1.05);

		ventana.disparar('pointerup');
		await dejarCorrer();

		expect(entorno.contexto.state).toBe('running');
		expect(entorno.alSaludar).toHaveBeenCalledOnce();
		expect(ventana.removeEventListener).toHaveBeenCalledWith('pointerup', expect.any(Function));
		expect(ventana.removeEventListener).toHaveBeenCalledWith('keydown', expect.any(Function));
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(1.05);

		const antes = intentos;
		ventana.disparar('keydown');
		await dejarCorrer();
		expect(intentos).toBe(antes);
	});
});
describe('otra app sonando', () => {
	it('al abrir con otra app sonando no pide ningún trozo y el saludo suena y avisa', async () => {
		const entorno = montar({
			suenaOtraApp: () => Promise.resolve(true),
			duracionDe: (ruta) => (ruta.includes('miga-saludo') ? 4 : 24.05)
		});

		entorno.musica.abrir();
		await dejarCorrer();

		expect(entorno.traer.mock.calls.map(([ruta]) => ruta)).toEqual(['/sonidos/miga-saludo-1.mp3']);
		expect(entorno.fuentes).toHaveLength(1);
		expect(entorno.rutaDe(entorno.fuentes[0])).toContain('miga-saludo');
		expect(entorno.fuentes[0].start).toHaveBeenCalledExactlyOnceWith(0.05);
		expect(entorno.alSaludar).toHaveBeenCalledOnce();
	});

	it('cuando termina el saludo a solas suspende el contexto', async () => {
		const entorno = montar({ suenaOtraApp: () => Promise.resolve(true) });
		entorno.musica.abrir();
		await dejarCorrer();
		expect(entorno.contexto.suspend).not.toHaveBeenCalled();

		entorno.fuentes[0].onended?.();

		expect(entorno.contexto.suspend).toHaveBeenCalledOnce();
	});

	it('sin saludo y con otra app sonando no crea el contexto', async () => {
		memoria.datos.set('mostrar-miga', '0');
		const entorno = montar({ suenaOtraApp: () => Promise.resolve(true) });

		entorno.musica.abrir();
		await dejarCorrer();

		expect(entorno.crearContexto).not.toHaveBeenCalled();
		expect(entorno.traer).not.toHaveBeenCalled();
		expect(entorno.fuentes).toHaveLength(0);
		expect(entorno.alSaludar).not.toHaveBeenCalled();
	});

	it('al volver con otra app sonando sigue en pausa y al volver sin ella continúa donde iba', async () => {
		memoria.datos.set('mostrar-miga', '0');
		let reloj = 1000;
		let sonando = false;
		const entorno = montar({
			ahora: () => reloj,
			suenaOtraApp: () => Promise.resolve(sonando)
		});
		entorno.musica.abrir();
		await dejarCorrer();
		entorno.contexto.currentTime = 5;
		vi.useFakeTimers();

		entorno.musica.pausar();
		await vi.advanceTimersByTimeAsync(300);
		expect(entorno.contexto.suspend).toHaveBeenCalledOnce();

		reloj += 20 * 60 * 1000;
		sonando = true;
		entorno.musica.volver();
		await dejarCorrer();
		expect(entorno.contexto.resume).not.toHaveBeenCalled();
		expect(entorno.traer).toHaveBeenCalledTimes(2);
		expect(entorno.encendido().gain.linearRampToValueAtTime).not.toHaveBeenCalledWith(1, 5.8);

		reloj = 1000 + 29 * 60 * 1000;
		sonando = false;
		entorno.musica.volver();
		await dejarCorrer();
		expect(entorno.contexto.resume).toHaveBeenCalledOnce();
		expect(entorno.encendido().gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(1, 5.8);
		expect(entorno.traer).toHaveBeenCalledTimes(2);
	});

	it('si nunca empezó ninguna canción, al volver sin otra app empieza una sin saludo', async () => {
		memoria.datos.set('mostrar-miga', '0');
		let reloj = 1000;
		let sonando = true;
		const entorno = montar({
			ahora: () => reloj,
			suenaOtraApp: () => Promise.resolve(sonando)
		});
		entorno.musica.abrir();
		await dejarCorrer();
		expect(entorno.traer).not.toHaveBeenCalled();

		entorno.musica.pausar();
		reloj += 5000;
		sonando = false;
		entorno.musica.volver();
		await dejarCorrer();

		expect(entorno.alSaludar).not.toHaveBeenCalled();
		const pedidas = entorno.traer.mock.calls.map(([ruta]) => ruta);
		expect(pedidas[0]).toBe('/musica/guarania-c-1.ogg');
		expect(pedidas.some((ruta) => String(ruta).includes('miga-saludo'))).toBe(false);
		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(0.05);
	});

	it('encender desde Configuración hace sonar la música aunque suene otra app y no pregunta', async () => {
		memoria.datos.set('musica-activada', '0');
		const entorno = montar({ suenaOtraApp: () => Promise.resolve(true) });

		entorno.musica.activar(true);
		expect(entorno.suenaOtraApp).not.toHaveBeenCalled();
		expect(entorno.traer).toHaveBeenCalledExactlyOnceWith('/musica/guarania-c-1.ogg');
		await dejarCorrer();

		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(0.05);
	});

	it('la respuesta que llega después de pausar no reanuda nada', async () => {
		memoria.datos.set('mostrar-miga', '0');
		let reloj = 1000;
		let resolver!: (sonando: boolean) => void;
		let llamadas = 0;
		const entorno = montar({
			ahora: () => reloj,
			suenaOtraApp: () => {
				llamadas += 1;
				if (llamadas === 1) return Promise.resolve(false);
				return new Promise<boolean>((listo) => {
					resolver = listo;
				});
			}
		});
		entorno.musica.abrir();
		await dejarCorrer();
		vi.useFakeTimers();
		entorno.musica.pausar();
		await vi.advanceTimersByTimeAsync(300);
		expect(entorno.contexto.suspend).toHaveBeenCalledOnce();

		reloj += 5000;
		entorno.musica.volver();
		entorno.musica.pausar();
		resolver(false);
		await dejarCorrer();

		expect(entorno.contexto.resume).not.toHaveBeenCalled();
		expect(
			entorno.encendido().gain.linearRampToValueAtTime.mock.calls.some(([valor]) => valor === 1)
		).toBe(false);
	});

	it('si la pausa duró menos de 2 segundos, volver no pregunta y reanuda', async () => {
		memoria.datos.set('mostrar-miga', '0');
		let reloj = 1000;
		let llamadas = 0;
		const entorno = montar({
			ahora: () => reloj,
			suenaOtraApp: () => {
				llamadas += 1;
				return Promise.resolve(false);
			}
		});
		entorno.musica.abrir();
		await dejarCorrer();
		vi.useFakeTimers();
		entorno.contexto.currentTime = 5;
		entorno.musica.pausar();
		await vi.advanceTimersByTimeAsync(300);
		expect(entorno.contexto.suspend).toHaveBeenCalledOnce();
		reloj += 1000;
		entorno.musica.volver();
		await dejarCorrer();

		expect(llamadas).toBe(1);
		expect(entorno.contexto.resume).toHaveBeenCalledOnce();
		expect(entorno.encendido().gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(1, 5.8);
	});

	it('volver a los 30 minutos con otra app sonando deja oír el saludo', async () => {
		let reloj = 1000;
		let sonando = false;
		const entorno = montar({ ahora: () => reloj, suenaOtraApp: () => Promise.resolve(sonando) });
		entorno.musica.abrir();
		await dejarCorrer();
		vi.useFakeTimers();
		entorno.musica.pausar();
		await vi.advanceTimersByTimeAsync(300);
		expect(entorno.encendido().gain.value).toBe(0);

		reloj += 30 * 60 * 1000;
		sonando = true;
		entorno.musica.volver();
		await dejarCorrer();

		expect(entorno.alSaludar).toHaveBeenCalledTimes(2);
		expect(entorno.encendido().gain.value).toBe(1);
	});

	it('la música callada por otra app no arranca al salir y volver enseguida', async () => {
		memoria.datos.set('mostrar-miga', '0');
		let reloj = 1000;
		let sonando = false;
		const entorno = montar({ ahora: () => reloj, suenaOtraApp: () => Promise.resolve(sonando) });
		entorno.musica.abrir();
		await dejarCorrer();
		vi.useFakeTimers();
		entorno.musica.pausar();
		await vi.advanceTimersByTimeAsync(300);
		reloj += 5000;
		sonando = true;
		entorno.musica.volver();
		await dejarCorrer();

		entorno.musica.pausar();
		await vi.advanceTimersByTimeAsync(300);
		reloj += 1000;
		entorno.musica.volver();
		await dejarCorrer();

		expect(entorno.contexto.resume).not.toHaveBeenCalled();
	});

	it('si nunca empezó ninguna canción pregunta también al volver enseguida', async () => {
		memoria.datos.set('mostrar-miga', '0');
		let reloj = 1000;
		const entorno = montar({ ahora: () => reloj, suenaOtraApp: () => Promise.resolve(true) });
		entorno.musica.abrir();
		await dejarCorrer();
		entorno.musica.pausar();
		reloj += 1000;
		entorno.musica.volver();
		await dejarCorrer();

		expect(entorno.traer).not.toHaveBeenCalled();
	});

	it('de fábrica le pregunta al teléfono', async () => {
		memoria.datos.set('mostrar-miga', '0');
		vi.mocked(suenaOtraApp).mockResolvedValueOnce(true);
		const crearContexto = vi.fn(() => null);

		crearMusica({ crearContexto }).abrir();
		await dejarCorrer();

		expect(suenaOtraApp).toHaveBeenCalledOnce();
		expect(crearContexto).not.toHaveBeenCalled();
	});

	it('si la consulta rechaza, abre como hoy', async () => {
		const entorno = montar({ suenaOtraApp: () => Promise.reject(new Error('falló')) });

		entorno.musica.abrir();
		await dejarCorrer();

		const pedidas = entorno.traer.mock.calls.map(([ruta]) => ruta);
		expect(pedidas).toContain('/sonidos/miga-saludo-1.mp3');
		expect(pedidas).toContain('/musica/guarania-c-1.ogg');
		expect(entorno.alSaludar).toHaveBeenCalledOnce();
		const cancion = entorno.fuentes.find((fuente) => entorno.rutaDe(fuente).includes('/musica/'));
		expect(cancion?.start).toHaveBeenCalledExactlyOnceWith(1.05);
	});
});
