import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import { actualizaciones, crearActualizaciones } from './actualizaciones.svelte';
import type { Publicada, Resultado } from './publicada';

const ULTIMA = 'actualizaciones-ultima';
const NUEVA = 'actualizaciones-nueva';
const AVISADA = 'actualizaciones-avisada';
const MODO = 'actualizaciones-modo';
const SOLO_WIFI = 'actualizaciones-solo-wifi';
const HUELLA = 'a'.repeat(64);
const AHORA = 1000000000000;

type EstadoPlugin = {
	puedeInstalar: boolean;
	puedeSola: boolean;
	redMedida: boolean;
	descargada: string;
};
type DatosEvento = { porcentaje?: number; estado?: 'porConfirmar' | 'cancelada' | 'fallo' };
type Escucha = (datos: DatosEvento) => void;

function publicada(version = '0.9.0', sha256 = HUELLA): Publicada {
	return {
		version,
		novedades: ['Una mejora'],
		url: `https://github.com/miguel-cinsfran/migarina/releases/download/v${version}/migarina.apk`,
		sha256,
		tamano: 1234567
	};
}

function crear(cambios: Parameters<typeof crearActualizaciones>[0] = {}) {
	let estadoPlugin: EstadoPlugin = {
		puedeInstalar: true,
		puedeSola: true,
		redMedida: false,
		descargada: ''
	};
	const escuchas = new Map<string, Escucha[]>();
	const remove = vi.fn(async () => undefined);
	const plugin = {
		estado: vi.fn(async () => ({ ...estadoPlugin })),
		descargar: vi.fn(async () => undefined),
		cancelar: vi.fn(async () => undefined),
		instalar: vi.fn(async () => undefined),
		abrirPermiso: vi.fn(async () => ({ puedeInstalar: true })),
		addListener: vi.fn(async (evento: string, escucha: Escucha) => {
			const lista = escuchas.get(evento) ?? [];
			lista.push(escucha);
			escuchas.set(evento, lista);
			return { remove };
		})
	};
	const traer = vi.fn(async (): Promise<Resultado> => ({ tipo: 'ninguna' }));
	const avisarVersion = vi.fn(async () => true);
	let ahora = AHORA;
	const instancia = crearActualizaciones({
		plugin,
		traer,
		avisarVersion,
		instalada: '0.8.0',
		ahora: () => ahora,
		nativo: () => true,
		...cambios
	});
	return {
		instancia,
		plugin,
		traer,
		avisarVersion,
		remove,
		fijarEstado: (cambio: Partial<EstadoPlugin>) => {
			estadoPlugin = { ...estadoPlugin, ...cambio };
		},
		fijarAhora: (valor: number) => {
			ahora = valor;
		},
		disparar: (evento: string, datos: DatosEvento) => {
			for (const escucha of escuchas.get(evento) ?? []) escucha(datos);
		}
	};
}

function limpiar() {
	for (const clave of [ULTIMA, NUEVA, AVISADA, MODO, SOLO_WIFI]) localStorage.removeItem(clave);
	vi.restoreAllMocks();
}

beforeEach(limpiar);
afterEach(limpiar);

describe('crearActualizaciones', () => {
	it('buscar guarda la respuesta y la última búsqueda', async () => {
		const { instancia, traer } = crear();
		traer.mockResolvedValue({ tipo: 'publicada', publicada: publicada() });

		expect(await instancia.buscar()).toBe('nueva');
		expect(instancia.fase).toBe('quieta');
		expect(instancia.nueva).toEqual(publicada());
		expect(instancia.ultimaBusqueda).toBe(AHORA);
		expect(instancia.fallo).toBeNull();
		expect(leerTexto(ULTIMA)).toBe(String(AHORA));
		expect(JSON.parse(leerTexto(NUEVA) ?? 'null')).toEqual(publicada());
	});

	it('ninguna y una versión que no es más nueva son alDia y descartan lo guardado', async () => {
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, traer } = crear();
		expect(instancia.nueva?.version).toBe('0.9.0');

		traer.mockResolvedValue({ tipo: 'ninguna' });
		expect(await instancia.buscar()).toBe('alDia');
		expect(instancia.nueva).toBeNull();
		expect(leerTexto(NUEVA)).toBe('');

		traer.mockResolvedValue({ tipo: 'publicada', publicada: publicada('0.8.0') });
		expect(await instancia.buscar()).toBe('alDia');
		expect(instancia.nueva).toBeNull();
	});

	it('un fallo de red no cuenta como búsqueda y conserva la nueva', async () => {
		guardarTexto(ULTIMA, '500');
		const { instancia, traer, fijarAhora } = crear();
		traer.mockResolvedValue({ tipo: 'publicada', publicada: publicada() });
		expect(await instancia.buscar()).toBe('nueva');

		traer.mockRejectedValueOnce(new Error('sin conexión'));
		expect(await instancia.buscar()).toBe('fallo');
		expect(instancia.fallo).toBe('busqueda');
		expect(instancia.nueva?.version).toBe('0.9.0');
		expect(instancia.ultimaBusqueda).toBe(AHORA);
		expect(leerTexto(ULTIMA)).toBe(String(AHORA));

		fijarAhora(AHORA + 1000);
		traer.mockResolvedValueOnce({ tipo: 'fallo' });
		expect(await instancia.buscar()).toBe('fallo');
		expect(instancia.ultimaBusqueda).toBe(AHORA);
	});

	it('refrescar pone el permiso y lista solo cuando la huella coincide', async () => {
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, fijarEstado } = crear();

		fijarEstado({ puedeInstalar: false, descargada: 'otra' });
		await instancia.refrescar();
		expect(instancia.puedeInstalar).toBe(false);
		expect(instancia.lista).toBe(false);

		fijarEstado({ puedeInstalar: true, descargada: HUELLA });
		await instancia.refrescar();
		expect(instancia.puedeInstalar).toBe(true);
		expect(instancia.lista).toBe(true);
	});

	it('descargar traduce cada código del plugin y pone lista al terminar', async () => {
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin } = crear();
		const codigos: [string, typeof instancia.fallo][] = [
			['RED', 'descarga'],
			['OCUPADO', 'descarga'],
			['ORIGEN', 'descarga'],
			['HUELLA', 'huella'],
			['ESPACIO', 'espacio'],
			['CANCELADA', 'cancelada']
		];
		for (const [codigo, fallo] of codigos) {
			plugin.descargar.mockRejectedValueOnce(Object.assign(new Error(codigo), { code: codigo }));
			expect(await instancia.descargar(), codigo).toBe(false);
			expect(instancia.fallo, codigo).toBe(fallo);
			expect(instancia.fase, codigo).toBe('quieta');
		}

		plugin.descargar.mockClear();
		plugin.descargar.mockResolvedValueOnce(undefined);
		expect(await instancia.descargar()).toBe(true);
		expect(instancia.lista).toBe(true);
		expect(instancia.fallo).toBeNull();
		expect(plugin.descargar).toHaveBeenCalledExactlyOnceWith({
			url: publicada().url,
			sha256: HUELLA
		});
	});

	it('cancelar pide el corte al plugin y no lanza', async () => {
		const { instancia, plugin } = crear();
		plugin.cancelar.mockRejectedValueOnce(new Error('ya cortada'));
		await expect(instancia.cancelar()).resolves.toBeUndefined();
		expect(plugin.cancelar).toHaveBeenCalledTimes(1);
	});

	it('instalar refresca, no llama sin permiso y pasa los textos', async () => {
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin, fijarEstado } = crear();
		fijarEstado({ puedeInstalar: false });

		expect(await instancia.instalar()).toBe('sinPermiso');
		expect(plugin.instalar).not.toHaveBeenCalled();

		fijarEstado({ puedeInstalar: true });
		expect(await instancia.instalar(true)).toBe('entregada');
		expect(plugin.instalar).toHaveBeenCalledExactlyOnceWith({
			sola: true,
			canal: M.actualizaciones.canal,
			titulo: M.actualizaciones.avisoHechaTitulo,
			texto: M.actualizaciones.avisoHecha('0.9.0')
		});

		plugin.instalar.mockRejectedValueOnce(new Error('sin espacio'));
		expect(await instancia.instalar()).toBe('fallo');
		expect(instancia.fallo).toBe('instalacion');
	});

	it('pedirPermiso actualiza puedeInstalar sin lanzar', async () => {
		const { instancia, plugin } = crear();
		await instancia.refrescar();
		expect(instancia.puedeInstalar).toBe(true);

		plugin.abrirPermiso.mockResolvedValueOnce({ puedeInstalar: false });
		await instancia.pedirPermiso();
		expect(instancia.puedeInstalar).toBe(false);

		plugin.abrirPermiso.mockRejectedValueOnce(new Error('ventana cerrada'));
		await expect(instancia.pedirPermiso()).resolves.toBeUndefined();
		expect(instancia.puedeInstalar).toBe(false);
	});

	it('alMostrarse no hace nada fuera de la aplicación instalada', async () => {
		const { instancia, plugin, traer } = crear({ nativo: () => false });
		await instancia.alMostrarse();
		expect(plugin.estado).not.toHaveBeenCalled();
		expect(traer).not.toHaveBeenCalled();
	});

	it('busca a las 24 horas, no a las 23 y también si la última quedó en el futuro', async () => {
		guardarTexto(ULTIMA, String(AHORA));
		const { instancia, traer, fijarAhora } = crear();

		fijarAhora(AHORA + 23 * 3600000);
		await instancia.alMostrarse();
		expect(traer).not.toHaveBeenCalled();

		fijarAhora(AHORA + 24 * 3600000);
		await instancia.alMostrarse();
		expect(traer).toHaveBeenCalledTimes(1);

		guardarTexto(ULTIMA, String(AHORA + 48 * 3600000));
		const futuro = crear();
		futuro.fijarAhora(AHORA + 24 * 3600000);
		await futuro.instancia.alMostrarse();
		expect(futuro.traer).toHaveBeenCalledTimes(1);
	});

	it('con nunca refresca pero no busca ni avisa', async () => {
		AJUSTES.actualizaciones.modo.guardar('nunca');
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin, traer, avisarVersion } = crear();
		await instancia.alMostrarse();
		expect(plugin.estado).toHaveBeenCalledTimes(1);
		expect(traer).not.toHaveBeenCalled();
		expect(avisarVersion).not.toHaveBeenCalled();
	});

	it('con avisar avisa disponible y no descarga', async () => {
		AJUSTES.actualizaciones.modo.guardar('avisar');
		guardarTexto(ULTIMA, String(AHORA));
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin, traer, avisarVersion } = crear();
		traer.mockResolvedValue({ tipo: 'publicada', publicada: publicada() });
		await instancia.alMostrarse();
		expect(plugin.descargar).not.toHaveBeenCalled();
		expect(avisarVersion).toHaveBeenCalledExactlyOnceWith('0.9.0', 'disponible');
	});

	it('con instalar descarga por su cuenta cuando la red lo permite y no avisa', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		guardarTexto(ULTIMA, String(AHORA));
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin, avisarVersion } = crear();
		await instancia.alMostrarse();
		expect(plugin.descargar).toHaveBeenCalledTimes(1);
		expect(instancia.fallo).toBeNull();
		expect(avisarVersion).not.toHaveBeenCalled();
	});

	it('con instalar y red medida no descarga si soloWifi está encendido', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		AJUSTES.actualizaciones.soloWifi.guardar(true);
		guardarTexto(ULTIMA, String(AHORA));
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin, avisarVersion, fijarEstado } = crear();
		fijarEstado({ redMedida: true });
		await instancia.alMostrarse();
		expect(plugin.descargar).not.toHaveBeenCalled();
		expect(avisarVersion).not.toHaveBeenCalled();
	});

	it('con instalar y red medida descarga si soloWifi está apagado', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		AJUSTES.actualizaciones.soloWifi.guardar(false);
		guardarTexto(ULTIMA, String(AHORA));
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin, fijarEstado } = crear();
		fijarEstado({ redMedida: true });
		await instancia.alMostrarse();
		expect(plugin.descargar).toHaveBeenCalledTimes(1);
	});

	it('con instalar avisa lista si falta el permiso o el teléfono no puede sola', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		guardarTexto(ULTIMA, String(AHORA));
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const sinPermiso = crear();
		sinPermiso.fijarEstado({ puedeInstalar: false });
		await sinPermiso.instancia.alMostrarse();
		expect(sinPermiso.avisarVersion).toHaveBeenCalledExactlyOnceWith('0.9.0', 'lista');
	});

	it('con instalar y sin puedeSola avisa lista', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		guardarTexto(ULTIMA, String(AHORA));
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const sinSola = crear();
		sinSola.fijarEstado({ puedeSola: false });
		await sinSola.instancia.alMostrarse();
		expect(sinSola.avisarVersion).toHaveBeenCalledExactlyOnceWith('0.9.0', 'lista');
	});

	it('avisa una sola vez por versión en dos arranques', async () => {
		AJUSTES.actualizaciones.modo.guardar('avisar');
		const primero = crear();
		primero.traer.mockResolvedValue({ tipo: 'publicada', publicada: publicada('0.9.0') });
		await primero.instancia.alMostrarse();
		expect(primero.avisarVersion).toHaveBeenCalledTimes(1);
		expect(leerTexto(AVISADA)).toBe('0.9.0');

		const segundo = crear();
		await segundo.instancia.alMostrarse();
		expect(segundo.avisarVersion).not.toHaveBeenCalled();
	});

	it('un fallo automático no deja fallo puesto', async () => {
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin, traer } = crear({ nativo: () => true });
		AJUSTES.actualizaciones.modo.guardar('avisar');
		traer.mockRejectedValueOnce(new Error('sin red'));
		plugin.estado.mockRejectedValueOnce(new Error('sin estado'));
		await instancia.alMostrarse();
		expect(instancia.fallo).toBeNull();
	});

	it('alOcultarse instala sola solo si todas las condiciones se cumplen', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin, fijarEstado } = crear();
		fijarEstado({ descargada: HUELLA });
		await instancia.refrescar();

		await instancia.alOcultarse(true);
		expect(plugin.instalar).toHaveBeenCalledExactlyOnceWith(
			expect.objectContaining({ sola: true })
		);
	});

	it('alOcultarse no instala si falta cualquiera de las condiciones', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const condiciones: [string, (caso: ReturnType<typeof crear>) => void, boolean][] = [
			['otro modo', () => AJUSTES.actualizaciones.modo.guardar('avisar'), true],
			['sin libre', () => undefined, false],
			['sin lista', (caso) => caso.fijarEstado({ descargada: '' }), true],
			['sin permiso', (caso) => caso.fijarEstado({ puedeInstalar: false }), true],
			['sin puedeSola', (caso) => caso.fijarEstado({ puedeSola: false }), true],
			[
				'fase ocupada',
				(caso) => {
					caso.plugin.descargar.mockImplementationOnce(
						() => new Promise<undefined>(() => undefined)
					);
					void caso.instancia.descargar();
				},
				true
			]
		];
		for (const [nombre, cambiar, libre] of condiciones) {
			AJUSTES.actualizaciones.modo.guardar('instalar');
			const caso = crear();
			caso.fijarEstado({ descargada: HUELLA });
			await caso.instancia.refrescar();
			cambiar(caso);
			await caso.instancia.alOcultarse(libre);
			expect(caso.plugin.instalar, nombre).not.toHaveBeenCalled();
		}
	});

	it('descarta una nueva guardada que ya se instaló o que no cumple la forma', () => {
		guardarTexto(NUEVA, JSON.stringify(publicada('0.8.0')));
		expect(crear().instancia.nueva).toBeNull();
		guardarTexto(NUEVA, JSON.stringify(publicada('v0.9.0')));
		expect(crear().instancia.nueva).toBeNull();
		guardarTexto(NUEVA, '{roto');
		expect(crear().instancia.nueva).toBeNull();
		guardarTexto(NUEVA, JSON.stringify(publicada('0.9.0')));
		expect(crear().instancia.nueva?.version).toBe('0.9.0');
	});

	it('dos llamadas simultáneas a la misma acción hacen una sola', async () => {
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, traer, plugin } = crear();

		let soltarBusqueda!: () => void;
		traer.mockImplementationOnce(
			() =>
				new Promise<Resultado>((resolver) => {
					soltarBusqueda = () => resolver({ tipo: 'publicada', publicada: publicada() });
				})
		);
		const primera = instancia.buscar();
		const segunda = instancia.buscar();
		expect(traer).toHaveBeenCalledTimes(1);
		soltarBusqueda();
		expect(await Promise.all([primera, segunda])).toEqual(['nueva', 'nueva']);

		let soltarDescarga!: () => void;
		plugin.descargar.mockImplementationOnce(
			() =>
				new Promise<undefined>((resolver) => {
					soltarDescarga = () => resolver(undefined);
				})
		);
		const tercera = instancia.descargar();
		const cuarta = instancia.descargar();
		expect(plugin.descargar).toHaveBeenCalledTimes(1);
		soltarDescarga();
		expect(await Promise.all([tercera, cuarta])).toEqual([true, true]);

		await instancia.refrescar();
		plugin.instalar.mockClear();
		expect(await Promise.all([instancia.instalar(), instancia.instalar()])).toEqual([
			'entregada',
			'entregada'
		]);
		expect(plugin.instalar).toHaveBeenCalledTimes(1);
	});

	it('escuchar sigue progreso e instalación y suelta los dos eventos', async () => {
		AJUSTES.actualizaciones.modo.guardar('avisar');
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, avisarVersion, disparar, remove } = crear();
		const soltar = instancia.escuchar();
		await Promise.resolve();

		disparar('progreso', { porcentaje: 42 });
		expect(instancia.porcentaje).toBe(42);
		disparar('instalacion', { estado: 'cancelada' });
		expect(instancia.fase).toBe('quieta');
		expect(instancia.fallo).toBe('cancelada');
		disparar('instalacion', { estado: 'fallo' });
		expect(instancia.fallo).toBe('instalacion');
		disparar('instalacion', { estado: 'porConfirmar' });
		expect(instancia.fallo).toBeNull();
		expect(avisarVersion).toHaveBeenCalledExactlyOnceWith('0.9.0', 'lista');

		soltar();
		expect(remove).toHaveBeenCalledTimes(2);
		disparar('progreso', { porcentaje: 99 });
		expect(instancia.porcentaje).toBe(42);
	});

	it('ofrece la instancia global en fase quieta', () => {
		expect(actualizaciones.fase).toBe('quieta');
		expect(typeof actualizaciones.buscar).toBe('function');
	});

	it('buscar conserva lista y porcentaje si la huella no cambia', async () => {
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, traer, fijarEstado, disparar } = crear();
		instancia.escuchar();
		fijarEstado({ descargada: HUELLA });
		await instancia.refrescar();
		disparar('progreso', { porcentaje: 100 });
		expect(instancia.lista).toBe(true);
		expect(instancia.porcentaje).toBe(100);

		traer.mockResolvedValue({ tipo: 'publicada', publicada: publicada() });
		expect(await instancia.buscar()).toBe('nueva');
		expect(instancia.lista).toBe(true);
		expect(instancia.porcentaje).toBe(100);
	});

	it('entregar el APK deja la fase en instalando hasta el evento de instalación', async () => {
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, plugin, disparar } = crear();
		instancia.escuchar();
		await instancia.refrescar();

		expect(await instancia.instalar(true)).toBe('entregada');
		expect(instancia.fase).toBe('instalando');
		disparar('instalacion', { estado: 'porConfirmar' });
		expect(instancia.fase).toBe('quieta');

		plugin.instalar.mockRejectedValueOnce(new Error('rechazada'));
		expect(await instancia.instalar()).toBe('fallo');
		expect(instancia.fase).toBe('quieta');
		expect(instancia.fallo).toBe('instalacion');
	});

	it('alMostrarse no hace nada mientras hay una descarga en curso', async () => {
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		let soltar!: () => void;
		const { instancia, plugin, traer, avisarVersion } = crear();
		plugin.descargar.mockImplementationOnce(
			() =>
				new Promise<undefined>((resolver) => {
					soltar = () => resolver(undefined);
				})
		);
		void instancia.descargar();
		expect(instancia.fase).toBe('descargando');

		await instancia.alMostrarse();
		expect(traer).not.toHaveBeenCalled();
		expect(avisarVersion).not.toHaveBeenCalled();
		expect(instancia.fase).toBe('descargando');
		soltar();
	});

	it('no marca la versión como avisada si no se mandó el aviso', async () => {
		AJUSTES.actualizaciones.modo.guardar('avisar');
		guardarTexto(ULTIMA, String(AHORA));
		guardarTexto(NUEVA, JSON.stringify(publicada()));
		const { instancia, avisarVersion } = crear();
		avisarVersion.mockResolvedValueOnce(false);

		await instancia.alMostrarse();
		expect(avisarVersion).toHaveBeenCalledTimes(1);
		expect(leerTexto(AVISADA)).toBeNull();

		await instancia.alMostrarse();
		expect(avisarVersion).toHaveBeenCalledTimes(2);
		expect(leerTexto(AVISADA)).toBe('0.9.0');

		await instancia.alMostrarse();
		expect(avisarVersion).toHaveBeenCalledTimes(2);
	});

	it('con instalar y sin descarga no avisa lista aunque falte el permiso o puedeSola', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		AJUSTES.actualizaciones.soloWifi.guardar(true);
		guardarTexto(ULTIMA, String(AHORA));
		guardarTexto(NUEVA, JSON.stringify(publicada()));

		const sinPermiso = crear();
		sinPermiso.fijarEstado({ redMedida: true, puedeInstalar: false });
		await sinPermiso.instancia.alMostrarse();
		expect(sinPermiso.plugin.descargar).not.toHaveBeenCalled();
		expect(sinPermiso.avisarVersion).not.toHaveBeenCalled();

		const sinSola = crear();
		sinSola.fijarEstado({ redMedida: true, puedeSola: false });
		await sinSola.instancia.alMostrarse();
		expect(sinSola.plugin.descargar).not.toHaveBeenCalled();
		expect(sinSola.avisarVersion).not.toHaveBeenCalled();
	});
});
