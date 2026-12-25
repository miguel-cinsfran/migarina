import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '$lib/datos/db';

type Pendiente = { id: number };
type OpcionesCancel = { notifications: Pendiente[] };
type NotificacionEnviada = {
	id: number;
	title: string;
	body: string;
	isExactNotification: boolean;
	schedule: { at: Date; allowWhileIdle: boolean };
	sound?: string;
	channelId: string;
	extra?: { destino: string };
};
type AccionDeAviso = { notification: { extra?: unknown } };
type EscuchaDeAviso = (accion: AccionDeAviso) => void;

const visibilidad = vi.hoisted(() => {
	const escuchas = new Set<() => void>();
	return {
		visibilityState: 'visible' as DocumentVisibilityState,
		escuchas,
		addEventListener: vi.fn((_tipo: string, fn: () => void) => {
			escuchas.add(fn);
		}),
		removeEventListener: vi.fn((_tipo: string, fn: () => void) => {
			escuchas.delete(fn);
		})
	};
});

const estado = vi.hoisted(() => ({
	escuchas: [] as EscuchaDeAviso[],
	remover: vi.fn(async () => undefined)
}));

const dobles = vi.hoisted(() => ({
	esNativo: vi.fn(() => true),
	obtenerAjustes: vi.fn(async () => ({
		id: 1,
		moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
		recargoPorciento: 0,
		sonidos: true,
		recordatorios: { entregas: false, cobros: false, respaldo: true } as {
			entregas: boolean;
			cobros: boolean;
			respaldo: boolean;
			sonido?: string;
		}
	})),
	listarPedidos: vi.fn(async () => [] as unknown[]),
	getPending: vi.fn(async () => ({ notifications: [] as Pendiente[] })),
	cancel: vi.fn(async (opciones: OpcionesCancel) => {
		if (opciones.notifications.length === 0) throw new Error('OS-PLUG-LNOT-0001');
	}),
	checkPermissions: vi.fn(async () => ({ display: 'granted' })),
	deleteChannel: vi.fn(async () => undefined),
	createChannel: vi.fn(async () => undefined),
	schedule: vi.fn(async (opciones: { notifications: NotificacionEnviada[] }) => opciones),
	requestPermissions: vi.fn(async () => ({ display: 'granted' })),
	addListener: vi.fn(async (_evento: string, callback: EscuchaDeAviso) => {
		estado.escuchas.push(callback);
		return { remove: estado.remover };
	})
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: dobles.esNativo } }));

vi.mock('@capacitor/local-notifications', () => ({
	LocalNotifications: {
		getPending: dobles.getPending,
		cancel: dobles.cancel,
		checkPermissions: dobles.checkPermissions,
		deleteChannel: dobles.deleteChannel,
		createChannel: dobles.createChannel,
		schedule: dobles.schedule,
		requestPermissions: dobles.requestPermissions,
		addListener: dobles.addListener
	}
}));

vi.mock('$lib/datos/consultas/ajustes', () => ({ obtenerAjustes: dobles.obtenerAjustes }));
vi.mock('$lib/datos/consultas/pedidos', () => ({ listarPedidos: dobles.listarPedidos }));

import {
	escucharToquesDeAvisos,
	probarAviso,
	sincronizarRecordatorios,
	vigilarRecordatorios
} from './recordatorios';

const sinPendientes = { notifications: [] as Pendiente[] };
const conPendientes = { notifications: [{ id: 7 }] };
const ajustesEncendidos = {
	id: 1,
	moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
	recargoPorciento: 0,
	sonidos: true,
	recordatorios: { entregas: true, cobros: true, respaldo: true }
};
const pedidoDePrueba = {
	id: 'p1',
	clienteId: null,
	fechaEntrega: '2026-03-11',
	horaEntrega: '',
	lugarEntrega: '',
	envioCentavos: 0,
	pagos: [],
	notas: '',
	estado: 'pendiente' as const,
	creadoEn: 1,
	entregadoEn: null
};

describe('sincronizarRecordatorios', () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date(2026, 2, 10, 12, 0, 0));
		vi.clearAllMocks();
		dobles.esNativo.mockReturnValue(true);
		dobles.obtenerAjustes.mockResolvedValue({
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 0,
			sonidos: true,
			recordatorios: { entregas: false, cobros: false, respaldo: true }
		});
		dobles.listarPedidos.mockResolvedValue([]);
		dobles.getPending.mockResolvedValue(sinPendientes);
		dobles.checkPermissions.mockResolvedValue({ display: 'granted' });
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('no llama al plugin si la plataforma no es nativa', async () => {
		dobles.esNativo.mockReturnValue(false);

		await sincronizarRecordatorios();

		expect(dobles.getPending).not.toHaveBeenCalled();
		expect(dobles.cancel).not.toHaveBeenCalled();
		expect(dobles.createChannel).not.toHaveBeenCalled();
		expect(dobles.schedule).not.toHaveBeenCalled();
	});

	it('crea el canal y programa los avisos sin cancelar si no hay pendientes', async () => {
		await sincronizarRecordatorios();

		expect(dobles.cancel).not.toHaveBeenCalled();
		expect(dobles.createChannel).toHaveBeenCalledWith(
			expect.objectContaining({
				id: 'recordatorios_miga',
				sound: 'mascota_aviso.mp3',
				vibration: true
			})
		);
		expect(dobles.schedule).toHaveBeenCalledWith({
			notifications: expect.arrayContaining([
				expect.objectContaining({
					channelId: 'recordatorios_miga',
					sound: 'mascota_aviso.mp3'
				})
			])
		});
	});

	it('programa cada aviso como inexacto y que despierta en reposo', async () => {
		await sincronizarRecordatorios();

		const opciones = dobles.schedule.mock.calls[0][0];
		expect(opciones.notifications.length).toBeGreaterThan(0);
		for (const notificacion of opciones.notifications) {
			expect(notificacion.isExactNotification).toBe(false);
			expect(notificacion.schedule.allowWhileIdle).toBe(true);
			expect(notificacion.schedule.at).toBeInstanceOf(Date);
		}
	});

	it('cancela la notificación pendiente de id 7', async () => {
		dobles.getPending.mockResolvedValue(conPendientes);

		await sincronizarRecordatorios();

		expect(dobles.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }] });
	});

	it('cancela lo pendiente pero no programa si no hay permiso', async () => {
		dobles.getPending.mockResolvedValue(conPendientes);
		dobles.checkPermissions.mockResolvedValue({ display: 'denied' });

		await sincronizarRecordatorios();

		expect(dobles.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }] });
		expect(dobles.schedule).not.toHaveBeenCalled();
	});

	it('cancela lo pendiente pero no programa si todos los interruptores están apagados', async () => {
		dobles.obtenerAjustes.mockResolvedValue({
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 0,
			sonidos: true,
			recordatorios: { entregas: false, cobros: false, respaldo: false }
		});
		dobles.getPending.mockResolvedValue(conPendientes);

		await sincronizarRecordatorios();

		expect(dobles.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }] });
		expect(dobles.schedule).not.toHaveBeenCalled();
	});

	it('cancela los propios y no el 1000 ni el 9100', async () => {
		dobles.getPending.mockResolvedValue({
			notifications: [{ id: 7 }, { id: 1000 }, { id: 9000 }, { id: 9100 }]
		});

		await sincronizarRecordatorios();

		expect(dobles.cancel).toHaveBeenCalledWith({ notifications: [{ id: 7 }] });
	});

	it('cada aviso lleva el destino de su tipo', async () => {
		dobles.obtenerAjustes.mockResolvedValue(ajustesEncendidos);
		dobles.listarPedidos.mockResolvedValue([
			{
				id: 'p7',
				nombreCliente: 'Alba',
				fechaEntrega: '2026-03-11',
				horaEntrega: '15:30',
				estado: 'pendiente',
				saldoCentavos: 0
			},
			{
				id: 'c3',
				nombreCliente: null,
				fechaEntrega: '',
				estado: 'entregado',
				saldoCentavos: 1000
			}
		]);

		await sincronizarRecordatorios();

		const enviadas = dobles.schedule.mock.calls[0][0].notifications;
		expect(enviadas.map((notificacion) => notificacion.extra?.destino)).toEqual(
			expect.arrayContaining(['/pedidos/p7', '/pedidos/por-cobrar', '/ajustes/respaldo'])
		);
		expect(enviadas.map((n) => n.body)).toContain(
			'Hoy entregas el pedido de Alba, a las 3:30 de la tarde.'
		);
	});

	it('programa los avisos en el canal del sonido elegido', async () => {
		dobles.obtenerAjustes.mockResolvedValue({
			...ajustesEncendidos,
			recordatorios: { ...ajustesEncendidos.recordatorios, sonido: 'cerca' }
		});

		await sincronizarRecordatorios();

		expect(dobles.createChannel).toHaveBeenCalledWith(
			expect.objectContaining({
				id: 'recordatorios_cerca',
				sound: 'aviso_cerca.mp3'
			})
		);
		const enviadas = dobles.schedule.mock.calls[0][0].notifications;
		expect(enviadas[0]).toMatchObject({
			channelId: 'recordatorios_cerca',
			sound: 'aviso_cerca.mp3'
		});
	});

	it('sin Miga usa el canal del teléfono sin sound aunque haya un maullido guardado', async () => {
		vi.stubGlobal('localStorage', {
			getItem: (clave: string) => (clave === 'mostrar-miga' ? '0' : null),
			setItem: () => undefined
		});
		dobles.obtenerAjustes.mockResolvedValue({
			...ajustesEncendidos,
			recordatorios: { ...ajustesEncendidos.recordatorios, sonido: 'largo' }
		});

		await sincronizarRecordatorios();

		expect(dobles.createChannel).toHaveBeenCalledWith({
			id: 'recordatorios_telefono',
			name: 'Recordatorios',
			importance: 4,
			vibration: true
		});
		const enviadas = dobles.schedule.mock.calls[0][0].notifications;
		expect(enviadas.length).toBeGreaterThan(0);
		for (const notificacion of enviadas) {
			expect(notificacion.channelId).toBe('recordatorios_telefono');
			expect(notificacion).not.toHaveProperty('sound');
		}
	});
});

describe('probarAviso', () => {
	const ahora = new Date(2026, 2, 10, 12, 0, 0).getTime();

	beforeEach(() => {
		vi.clearAllMocks();
		dobles.esNativo.mockReturnValue(true);
		dobles.obtenerAjustes.mockResolvedValue({
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 0,
			sonidos: true,
			recordatorios: { entregas: false, cobros: false, respaldo: true }
		});
		dobles.checkPermissions.mockResolvedValue({ display: 'granted' });
		dobles.requestPermissions.mockResolvedValue({ display: 'granted' });
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('fuera de nativo devuelve noDisponible sin llamar al plugin', async () => {
		dobles.esNativo.mockReturnValue(false);

		expect(await probarAviso(ahora)).toBe('noDisponible');
		expect(dobles.checkPermissions).not.toHaveBeenCalled();
		expect(dobles.requestPermissions).not.toHaveBeenCalled();
		expect(dobles.createChannel).not.toHaveBeenCalled();
		expect(dobles.schedule).not.toHaveBeenCalled();
	});

	it('sin permiso aun después de pedirlo devuelve sinPermiso y no programa', async () => {
		dobles.checkPermissions.mockResolvedValue({ display: 'denied' });
		dobles.requestPermissions.mockResolvedValue({ display: 'denied' });

		expect(await probarAviso(ahora)).toBe('sinPermiso');
		expect(dobles.requestPermissions).toHaveBeenCalledOnce();
		expect(dobles.createChannel).not.toHaveBeenCalled();
		expect(dobles.schedule).not.toHaveBeenCalled();
	});

	it('programa la prueba si el permiso se concede al pedirlo', async () => {
		dobles.checkPermissions.mockResolvedValue({ display: 'denied' });

		expect(await probarAviso(ahora)).toBe('programado');
		expect(dobles.requestPermissions).toHaveBeenCalledOnce();
		expect(dobles.schedule).toHaveBeenCalledOnce();
	});

	it('con permiso crea el canal y programa la 9000 a ahora más 3 segundos', async () => {
		expect(await probarAviso(ahora)).toBe('programado');
		expect(dobles.requestPermissions).not.toHaveBeenCalled();
		expect(dobles.createChannel).toHaveBeenCalledWith({
			id: 'recordatorios_miga',
			name: 'Recordatorios',
			importance: 4,
			sound: 'mascota_aviso.mp3',
			vibration: true
		});
		expect(dobles.schedule).toHaveBeenCalledWith({
			notifications: [
				{
					id: 9000,
					title: 'Prueba',
					body: 'Así suenan los recordatorios.',
					schedule: { at: new Date(ahora + 3000), allowWhileIdle: true },
					isExactNotification: false,
					sound: 'mascota_aviso.mp3',
					channelId: 'recordatorios_miga'
				}
			]
		});
	});

	it('no frena si falla la creación del canal', async () => {
		dobles.createChannel.mockRejectedValueOnce(new Error('sin canales'));

		expect(await probarAviso(ahora)).toBe('programado');
		expect(dobles.schedule).toHaveBeenCalledOnce();
	});

	it('devuelve fallo si schedule rechaza', async () => {
		dobles.schedule.mockRejectedValueOnce(new Error('OS-PLUG-LNOT-0001'));

		expect(await probarAviso(ahora)).toBe('fallo');
	});

	it('usa el sonido elegido en la prueba de aviso', async () => {
		dobles.obtenerAjustes.mockResolvedValue({
			...ajustesEncendidos,
			recordatorios: { ...ajustesEncendidos.recordatorios, sonido: 'largo' }
		});

		expect(await probarAviso(ahora)).toBe('programado');
		expect(dobles.schedule).toHaveBeenCalledWith({
			notifications: [
				expect.objectContaining({
					id: 9000,
					channelId: 'recordatorios_largo',
					sound: 'aviso_largo.mp3'
				})
			]
		});
	});

	it('sin Miga prueba el aviso por el canal del teléfono sin sound', async () => {
		vi.stubGlobal('localStorage', {
			getItem: (clave: string) => (clave === 'mostrar-miga' ? '0' : null),
			setItem: () => undefined
		});
		dobles.obtenerAjustes.mockResolvedValue({
			...ajustesEncendidos,
			recordatorios: { ...ajustesEncendidos.recordatorios, sonido: 'cerca' }
		});

		expect(await probarAviso(ahora)).toBe('programado');
		expect(dobles.schedule.mock.calls[0][0].notifications[0].channelId).toBe(
			'recordatorios_telefono'
		);
		expect(dobles.schedule.mock.calls[0][0].notifications[0]).not.toHaveProperty('sound');
	});
});

describe('vigilarRecordatorios', () => {
	beforeEach(async () => {
		await db.pedidos.clear();
		await db.ajustes.clear();
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
		vi.setSystemTime(new Date(2026, 2, 10, 12, 0, 0));
		vi.clearAllMocks();
		vi.stubGlobal('document', visibilidad);
		visibilidad.escuchas.clear();
		visibilidad.visibilityState = 'visible';
		dobles.esNativo.mockReturnValue(true);
		dobles.obtenerAjustes.mockResolvedValue(ajustesEncendidos);
		dobles.listarPedidos.mockImplementation(() => (db.pedidos.toArray(), Promise.resolve([])));
		dobles.getPending.mockResolvedValue(sinPendientes);
		dobles.checkPermissions.mockResolvedValue({ display: 'granted' });
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('si no es el teléfono no hace nada', async () => {
		dobles.esNativo.mockReturnValue(false);

		vigilarRecordatorios();
		await vi.advanceTimersByTimeAsync(400);

		expect(dobles.obtenerAjustes).not.toHaveBeenCalled();
		expect(visibilidad.addEventListener).not.toHaveBeenCalled();
	});

	it('liveQuery detecta el cambio de estado de un pedido y rehace los avisos', async () => {
		await db.pedidos.add(pedidoDePrueba);
		const cortar = vigilarRecordatorios();
		await vi.advanceTimersByTimeAsync(400);
		expect(dobles.schedule).toHaveBeenCalledOnce();

		await db.pedidos.update('p1', { estado: 'entregado' });
		await vi.advanceTimersByTimeAsync(400);
		expect(dobles.schedule).toHaveBeenCalledTimes(2);

		cortar();
	});

	it('dos cambios seguidos rehacen una vez', async () => {
		const cortar = vigilarRecordatorios();
		await db.pedidos.add(pedidoDePrueba);
		await db.pedidos.update('p1', { estado: 'entregado' });
		await vi.advanceTimersByTimeAsync(400);

		expect(dobles.schedule).toHaveBeenCalledOnce();
		cortar();
	});

	it('un cambio durante una corrida provoca otra al terminar', async () => {
		let resolverPrimera!: (valor: typeof ajustesEncendidos) => void;
		dobles.obtenerAjustes
			.mockImplementationOnce(
				() =>
					new Promise((resolver) => {
						resolverPrimera = resolver;
					})
			)
			.mockResolvedValue(ajustesEncendidos);

		const cortar = vigilarRecordatorios();
		await vi.advanceTimersByTimeAsync(400);
		expect(dobles.obtenerAjustes).toHaveBeenCalledOnce();

		await db.pedidos.add(pedidoDePrueba);
		await vi.advanceTimersByTimeAsync(400);
		expect(dobles.obtenerAjustes).toHaveBeenCalledOnce();

		resolverPrimera(ajustesEncendidos);
		await vi.advanceTimersByTimeAsync(0);

		expect(dobles.obtenerAjustes).toHaveBeenCalledTimes(2);
		expect(dobles.schedule).toHaveBeenCalledTimes(2);
		cortar();
	});

	it('rehace los avisos cuando la aplicación vuelve a verse', async () => {
		const cortar = vigilarRecordatorios();
		await vi.advanceTimersByTimeAsync(400);
		expect(dobles.schedule).toHaveBeenCalledOnce();

		for (const escucha of [...visibilidad.escuchas]) escucha();
		await vi.advanceTimersByTimeAsync(400);
		expect(dobles.schedule).toHaveBeenCalledTimes(2);

		cortar();
	});

	it('después de cortar no corre más', async () => {
		const cortar = vigilarRecordatorios();
		cortar();
		await vi.advanceTimersByTimeAsync(400);
		await db.pedidos.add(pedidoDePrueba);
		await vi.advanceTimersByTimeAsync(400);

		expect(dobles.obtenerAjustes).not.toHaveBeenCalled();
		expect(visibilidad.removeEventListener).toHaveBeenCalledOnce();
	});
});

describe('escucharToquesDeAvisos', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		estado.escuchas.length = 0;
		dobles.esNativo.mockReturnValue(true);
	});

	const tocar = (destino: unknown) => {
		for (const escucha of [...estado.escuchas]) {
			escucha({ notification: { extra: destino === undefined ? undefined : { destino } } });
		}
	};

	it('abre los destinos propios y deja de escuchar al cortar', async () => {
		const abrir = vi.fn();
		const cortar = escucharToquesDeAvisos(abrir);
		await Promise.resolve();

		tocar('/pedidos/p1');
		tocar('/');
		tocar('/ajustes/respaldo');
		expect(abrir.mock.calls).toEqual([['/pedidos/p1'], ['/'], ['/ajustes/respaldo']]);

		cortar();
		await Promise.resolve();
		expect(estado.remover).toHaveBeenCalledOnce();
	});

	it('no abre destinos ajenos ni vacíos', async () => {
		const abrir = vi.fn();
		const cortar = escucharToquesDeAvisos(abrir);
		await Promise.resolve();

		tocar('https://migarina.example');
		tocar('//otro');
		tocar('');
		tocar(undefined);
		expect(abrir).not.toHaveBeenCalled();

		cortar();
	});
});
