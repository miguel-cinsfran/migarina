import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { M } from '$lib/mensajes/ui';

type Notificacion = {
	id: number;
	title: string;
	body: string;
	isExactNotification: boolean;
	schedule: { at: Date; allowWhileIdle: boolean };
	sound: string;
	channelId: string;
	extra: { destino: string };
};

const dobles = vi.hoisted(() => ({
	esNativo: vi.fn(() => true),
	checkExactNotificationSetting: vi.fn(async () => ({ exact_alarm: 'denied' })),
	createChannel: vi.fn(async () => undefined),
	cancel: vi.fn(async () => undefined),
	schedule: vi.fn(async (opciones: { notifications: unknown[] }) => opciones)
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: dobles.esNativo } }));
vi.mock('@capacitor/local-notifications', () => ({
	LocalNotifications: {
		checkExactNotificationSetting: dobles.checkExactNotificationSetting,
		createChannel: dobles.createChannel,
		cancel: dobles.cancel,
		schedule: dobles.schedule
	}
}));

import { cancelarAviso, programarAviso } from './aviso';

const fin = Date.UTC(2026, 11, 23, 12, 0, 0);
const temporizador = {
	recetaId: 'r1',
	receta: 'Galletas',
	texto: '15 minutos',
	fin
};

function programada(): Notificacion {
	const llamada = dobles.schedule.mock.calls.at(-1);
	return llamada![0].notifications[0] as Notificacion;
}

beforeEach(() => {
	vi.clearAllMocks();
	dobles.esNativo.mockReturnValue(true);
	dobles.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'denied' });
	dobles.createChannel.mockResolvedValue(undefined);
	dobles.cancel.mockResolvedValue(undefined);
	dobles.schedule.mockImplementation(async (opciones) => opciones);
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('aviso del temporizador de cocina', () => {
	it('programa el aviso dos segundos después del fin en el canal propio', async () => {
		await programarAviso(temporizador, () => true);

		expect(dobles.cancel).toHaveBeenCalledTimes(1);
		expect(dobles.createChannel).toHaveBeenCalledWith({
			id: 'temporizador_cocina',
			name: M.cocina.canal,
			importance: 5,
			sound: 'mascota_aviso.mp3',
			vibration: true
		});
		expect(programada()).toEqual({
			id: 9100,
			title: M.cocina.tituloAviso,
			body: M.cocina.avisoTemporizador('15 minutos', 'Galletas'),
			isExactNotification: false,
			schedule: { at: new Date(fin + 2000), allowWhileIdle: true },
			sound: 'mascota_aviso.mp3',
			channelId: 'temporizador_cocina',
			extra: { destino: '/recetas/r1/cocinar' }
		});
	});

	it('pide la hora exacta solo si hay permiso', async () => {
		dobles.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'granted' });
		await programarAviso(temporizador, () => true);
		expect(programada().isExactNotification).toBe(true);

		dobles.checkExactNotificationSetting.mockResolvedValue({ exact_alarm: 'prompt' });
		await programarAviso(temporizador, () => true);
		expect(programada().isExactNotification).toBe(false);
	});

	it('cancela el aviso si el temporizador dejó de estar vigente al resolverse schedule', async () => {
		let resolver: () => void = () => undefined;
		let avisoLlamado: () => void = () => undefined;
		const listo = new Promise<void>((resolverListo) => {
			avisoLlamado = resolverListo;
		});
		dobles.schedule.mockImplementation(
			(opciones) =>
				new Promise((resolverPromesa) => {
					resolver = () => resolverPromesa(opciones);
					avisoLlamado();
				})
		);

		const pendiente = programarAviso(temporizador, () => false);
		await listo;
		dobles.cancel.mockClear();
		resolver();
		await pendiente;

		expect(dobles.cancel).toHaveBeenCalledTimes(1);
		expect(dobles.cancel).toHaveBeenCalledWith({ notifications: [{ id: 9100 }] });
	});

	it('cancela el aviso al detener o al terminar con la aplicación abierta', async () => {
		await cancelarAviso();
		expect(dobles.cancel).toHaveBeenCalledWith({ notifications: [{ id: 9100 }] });
		expect(dobles.schedule).not.toHaveBeenCalled();
	});

	it('no hace nada en la web', async () => {
		dobles.esNativo.mockReturnValue(false);

		await programarAviso(temporizador, () => true);
		await cancelarAviso();

		expect(dobles.checkExactNotificationSetting).not.toHaveBeenCalled();
		expect(dobles.createChannel).not.toHaveBeenCalled();
		expect(dobles.schedule).not.toHaveBeenCalled();
		expect(dobles.cancel).not.toHaveBeenCalled();
	});

	it('un rechazo del plugin no sale de ahí', async () => {
		dobles.checkExactNotificationSetting.mockRejectedValue(new Error('sin permiso'));
		dobles.createChannel.mockRejectedValue(new Error('sin canal'));
		dobles.schedule.mockRejectedValue(new Error('no programó'));
		dobles.cancel.mockRejectedValue(new Error('no canceló'));

		await expect(programarAviso(temporizador, () => true)).resolves.toBeUndefined();
		await expect(cancelarAviso()).resolves.toBeUndefined();
	});
});
