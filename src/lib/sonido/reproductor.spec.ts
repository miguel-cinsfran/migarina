import { afterEach, describe, expect, it, vi } from 'vitest';
import { crearReproductorDeAudio, reproductorDeAudio } from './reproductor';

interface FuenteFalsa {
	buffer: unknown;
	playbackRate: { value: number };
	connect: ReturnType<typeof vi.fn>;
	start: ReturnType<typeof vi.fn>;
	stop: ReturnType<typeof vi.fn>;
	onended: (() => void) | null;
}

function contextoFalso(
	estado: AudioContextState = 'running',
	alReanudar?: () => Promise<void>,
	alSuspender?: () => Promise<void>
) {
	const fuentes: FuenteFalsa[] = [];
	const ganancias: { gain: { value: number }; connect: ReturnType<typeof vi.fn> }[] = [];
	const contexto = {
		state: estado,
		destination: {},
		createGain: vi.fn(() => {
			const ganancia = { gain: { value: 1 }, connect: vi.fn() };
			ganancias.push(ganancia);
			return ganancia;
		}),
		createBufferSource: vi.fn(() => {
			const fuente: FuenteFalsa = {
				buffer: null,
				playbackRate: { value: 1 },
				connect: vi.fn(),
				start: vi.fn(),
				stop: vi.fn(() => fuente.onended?.()),
				onended: null
			};
			fuentes.push(fuente);
			return fuente;
		}),
		decodeAudioData: vi.fn(async () => ({ duracion: 1 })),
		resume: vi.fn(async () => {
			if (alReanudar) await alReanudar();
			contexto.state = 'running';
		}),
		suspend: vi.fn(async () => {
			if (alSuspender) await alSuspender();
			contexto.state = 'suspended';
		})
	};
	return { contexto, fuentes, ganancias };
}

function traerFalso(ok = true) {
	return vi.fn(async () => ({
		ok,
		arrayBuffer: async () => new ArrayBuffer(8)
	}));
}

function montar(
	estado: AudioContextState = 'running',
	alReanudar?: () => Promise<void>,
	alSuspender?: () => Promise<void>
) {
	const { contexto, fuentes, ganancias } = contextoFalso(estado, alReanudar, alSuspender);
	const traer = traerFalso();
	const crearContexto = vi.fn(() => contexto as unknown as AudioContext);
	return {
		contexto,
		fuentes,
		ganancias,
		traer,
		crearContexto,
		reproductor: crearReproductorDeAudio({ crearContexto, traer })
	};
}

function crearReproductorConTraer(ok: boolean) {
	const { contexto, fuentes } = contextoFalso();
	const traer = traerFalso(ok);
	return {
		contexto,
		fuentes,
		traer,
		reproductor: crearReproductorDeAudio({
			crearContexto: () => contexto as unknown as AudioContext,
			traer
		})
	};
}

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('reproductor de audio', () => {
	it('sin AudioContext en el entorno devuelve null', () => {
		vi.stubGlobal('AudioContext', undefined);
		expect(reproductorDeAudio.cargar('/sonidos/prueba.mp3')).toBeNull();
	});

	it('crea un único contexto compartido la primera vez que se carga un sonido', () => {
		const { crearContexto, reproductor } = montar();
		expect(crearContexto).not.toHaveBeenCalled();
		reproductor.cargar('/sonidos/uno.mp3');
		reproductor.cargar('/sonidos/dos.mp3');
		expect(crearContexto).toHaveBeenCalledOnce();
	});

	it('baja y decodifica el archivo una sola vez y lleva ganancia y velocidad a los nodos', async () => {
		const { contexto, fuentes, ganancias, traer, reproductor } = montar();
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		await sonido?.reproducir(0.4, 0.92);

		expect(traer).toHaveBeenCalledOnce();
		expect(traer).toHaveBeenCalledWith('/sonidos/uno.mp3');
		expect(contexto.decodeAudioData).toHaveBeenCalledOnce();
		expect(ganancias).toHaveLength(1);
		expect(ganancias[0].gain.value).toBe(0.4);
		expect(fuentes[0].playbackRate.value).toBe(0.92);
		expect(fuentes[0].buffer).toEqual({ duracion: 1 });
		expect(fuentes[0].connect).toHaveBeenCalledWith(ganancias[0]);
		expect(ganancias[0].connect).toHaveBeenCalledWith(contexto.destination);
		expect(fuentes[0].start).toHaveBeenCalledOnce();
	});

	it('dos reproducciones seguidas bajan el archivo una sola vez', async () => {
		const { contexto, fuentes, traer, reproductor } = montar();
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		await Promise.all([sonido?.reproducir(0.4), sonido?.reproducir(0.4)]);

		expect(traer).toHaveBeenCalledOnce();
		expect(contexto.decodeAudioData).toHaveBeenCalledOnce();
		expect(fuentes).toHaveLength(2);
	});

	it('la segunda reproducción del mismo archivo detiene la primera', async () => {
		const { fuentes, reproductor } = montar();
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		await sonido?.reproducir(0.4);
		await sonido?.reproducir(0.7);

		expect(fuentes[0].stop).toHaveBeenCalledOnce();
		expect(fuentes[1].start).toHaveBeenCalledOnce();
	});

	it('un contexto suspendido que arranca reproduce el sonido', async () => {
		const { contexto, fuentes, reproductor } = montar('suspended');
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		await sonido?.reproducir(0.5);

		expect(contexto.resume).toHaveBeenCalledOnce();
		expect(fuentes[0].start).toHaveBeenCalledOnce();
	});

	it('un contexto que no arranca en 300 ms descarta el sonido y no lo guarda en cola', async () => {
		vi.useFakeTimers();
		let reanudar!: () => void;
		const alReanudar = () =>
			new Promise<void>((resolver) => {
				reanudar = resolver;
			});
		const { contexto, fuentes, reproductor } = montar('suspended', alReanudar);
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		const reproduccion = sonido?.reproducir(0.5);
		await vi.advanceTimersByTimeAsync(300);
		await reproduccion;
		expect(contexto.resume).toHaveBeenCalledOnce();
		expect(fuentes).toHaveLength(0);

		reanudar();
		await vi.advanceTimersByTimeAsync(1000);
		expect(contexto.state).toBe('running');
		expect(fuentes).toHaveLength(0);
	});

	it('un resume que rechaza queda en silencio', async () => {
		const { contexto, fuentes, reproductor } = montar('suspended');
		contexto.resume.mockRejectedValueOnce(new Error('sin permiso'));
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		await expect(sonido?.reproducir(0.5)).resolves.toBeUndefined();
		expect(fuentes).toHaveLength(0);
	});

	it('una respuesta que no es ok no rechaza ni suena', async () => {
		const { contexto, fuentes, traer, reproductor } = crearReproductorConTraer(false);
		const sonido = reproductor.cargar('/sonidos/ausente.mp3');

		await expect(sonido?.reproducir(0.5)).resolves.toBeUndefined();
		expect(traer).toHaveBeenCalledOnce();
		expect(contexto.decodeAudioData).not.toHaveBeenCalled();
		expect(fuentes).toHaveLength(0);
	});

	it('un audio que no se puede decodificar no rechaza ni suena', async () => {
		const { contexto, fuentes, reproductor } = montar();
		contexto.decodeAudioData.mockRejectedValueOnce(new Error('formato inválido'));
		const sonido = reproductor.cargar('/sonidos/roto.mp3');

		await expect(sonido?.reproducir(0.5)).resolves.toBeUndefined();
		expect(fuentes).toHaveLength(0);
	});

	it('un contexto que falla al crearse devuelve null', () => {
		const reproductor = crearReproductorDeAudio({
			crearContexto: () => {
				throw new Error('sin audio');
			},
			traer: traerFalso()
		});
		expect(reproductor.cargar('/sonidos/uno.mp3')).toBeNull();
	});

	it('a los 10 segundos de terminar el último sonido suspende el contexto', async () => {
		vi.useFakeTimers();
		const { contexto, fuentes, reproductor } = montar();
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		await sonido?.reproducir(0.5);
		fuentes[0].onended?.();

		await vi.advanceTimersByTimeAsync(9999);
		expect(contexto.suspend).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		expect(contexto.suspend).toHaveBeenCalledOnce();
	});

	it('un sonido a los 9 segundos cancela la suspensión por inactividad', async () => {
		vi.useFakeTimers();
		const { contexto, fuentes, reproductor } = montar();
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		await sonido?.reproducir(0.5);
		fuentes[0].onended?.();

		await vi.advanceTimersByTimeAsync(9000);
		await sonido?.reproducir(0.5);
		await vi.advanceTimersByTimeAsync(1000);
		expect(contexto.suspend).not.toHaveBeenCalled();

		fuentes[1].onended?.();
		await vi.advanceTimersByTimeAsync(10_000);
		expect(contexto.suspend).toHaveBeenCalledOnce();
	});

	it('suspende a los 10 segundos de crear el contexto si nunca sonó nada', async () => {
		vi.useFakeTimers();
		const { contexto, reproductor } = montar();
		reproductor.cargar('/sonidos/uno.mp3');

		await vi.advanceTimersByTimeAsync(9999);
		expect(contexto.suspend).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		expect(contexto.suspend).toHaveBeenCalledOnce();
	});

	it('suspende a los 10 segundos de un intento descartado aunque el contexto arranque después', async () => {
		vi.useFakeTimers();
		let reanudar!: () => void;
		const alReanudar = () =>
			new Promise<void>((resolver) => {
				reanudar = resolver;
			});
		const { contexto, fuentes, reproductor } = montar('suspended', alReanudar);
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		const reproduccion = sonido?.reproducir(0.5);
		await vi.advanceTimersByTimeAsync(300);
		await reproduccion;
		expect(fuentes).toHaveLength(0);

		reanudar();
		await vi.advanceTimersByTimeAsync(9699);
		expect(contexto.state).toBe('running');
		expect(contexto.suspend).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		expect(contexto.suspend).toHaveBeenCalledOnce();
	});

	it('pide resume antes de arrancar si suspend sigue en marcha', async () => {
		vi.useFakeTimers();
		let terminarSuspension!: () => void;
		const alSuspender = () =>
			new Promise<void>((resolver) => {
				terminarSuspension = resolver;
			});
		const { contexto, fuentes, reproductor } = montar('running', undefined, alSuspender);
		const sonido = reproductor.cargar('/sonidos/uno.mp3');

		await vi.advanceTimersByTimeAsync(10_000);
		expect(contexto.suspend).toHaveBeenCalledOnce();
		expect(contexto.state).toBe('running');

		await sonido?.reproducir(0.5);

		expect(contexto.resume).toHaveBeenCalledOnce();
		expect(contexto.resume.mock.invocationCallOrder[0]).toBeLessThan(
			fuentes[0].start.mock.invocationCallOrder[0]
		);
		expect(fuentes[0].start).toHaveBeenCalledOnce();
		terminarSuspension();
		await vi.advanceTimersByTimeAsync(0);
	});
});
function documentoFalso() {
	const oyentes = new Map<string, Set<() => void>>();
	const documento = {
		visibilityState: 'visible' as DocumentVisibilityState,
		addEventListener: vi.fn((tipo: string, oyente: () => void) => {
			if (!oyentes.has(tipo)) oyentes.set(tipo, new Set());
			oyentes.get(tipo)!.add(oyente);
		}),
		removeEventListener: vi.fn((tipo: string, oyente: () => void) => {
			oyentes.get(tipo)?.delete(oyente);
		}),
		disparar(tipo: string) {
			for (const oyente of [...(oyentes.get(tipo) ?? [])]) oyente();
		}
	};
	vi.stubGlobal('document', documento);
	return documento;
}

describe('página oculta', () => {
	it('con la página oculta y nada sonando suspende en seguida', async () => {
		vi.useFakeTimers();
		const documento = documentoFalso();
		const { contexto, reproductor } = montar();
		reproductor.cargar('/sonidos/uno.mp3');
		expect(documento.addEventListener).toHaveBeenCalledWith(
			'visibilitychange',
			expect.any(Function)
		);

		documento.visibilityState = 'hidden';
		documento.disparar('visibilitychange');
		await vi.advanceTimersByTimeAsync(0);

		expect(contexto.suspend).toHaveBeenCalledOnce();
	});

	it('con la página oculta y algo sonando suspende cuando termina el último', async () => {
		vi.useFakeTimers();
		const documento = documentoFalso();
		const { contexto, fuentes, reproductor } = montar();
		const sonido = reproductor.cargar('/sonidos/uno.mp3');
		await sonido?.reproducir(0.5);

		documento.visibilityState = 'hidden';
		documento.disparar('visibilitychange');
		await vi.advanceTimersByTimeAsync(0);
		expect(contexto.suspend).not.toHaveBeenCalled();

		fuentes[0].onended?.();
		await vi.advanceTimersByTimeAsync(0);
		expect(contexto.suspend).toHaveBeenCalledOnce();

		documento.visibilityState = 'visible';
		await sonido?.reproducir(0.5);
		expect(contexto.resume).toHaveBeenCalledOnce();
		expect(fuentes).toHaveLength(2);
	});
});
