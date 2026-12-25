import { beforeEach, describe, expect, it, vi } from 'vitest';
import { M } from '$lib/mensajes/ui';

const dobles = vi.hoisted(() => ({
	checkPermissions: vi.fn(async () => ({ display: 'granted' })),
	requestPermissions: vi.fn(async () => ({ display: 'granted' })),
	createChannel: vi.fn(async () => undefined),
	schedule: vi.fn(async () => undefined)
}));

vi.mock('@capacitor/local-notifications', () => ({
	LocalNotifications: {
		checkPermissions: dobles.checkPermissions,
		requestPermissions: dobles.requestPermissions,
		createChannel: dobles.createChannel,
		schedule: dobles.schedule
	}
}));

import { avisarVersion } from './aviso';

beforeEach(() => {
	vi.clearAllMocks();
	dobles.checkPermissions.mockResolvedValue({ display: 'granted' });
	dobles.createChannel.mockResolvedValue(undefined);
});

describe('avisarVersion', () => {
	it('no pide permiso ni avisa si no lo hay', async () => {
		dobles.checkPermissions.mockResolvedValue({ display: 'denied' });
		await expect(avisarVersion('0.9.0', 'disponible')).resolves.toBe(false);
		expect(dobles.requestPermissions).not.toHaveBeenCalled();
		expect(dobles.createChannel).not.toHaveBeenCalled();
		expect(dobles.schedule).not.toHaveBeenCalled();
	});

	it('crea su canal sin sonido y avisa una vez por versión disponible', async () => {
		await expect(avisarVersion('0.9.0', 'disponible')).resolves.toBe(true);
		expect(dobles.createChannel).toHaveBeenCalledExactlyOnceWith({
			id: 'actualizaciones',
			name: M.actualizaciones.canal,
			importance: 3
		});
		expect(dobles.schedule).toHaveBeenCalledExactlyOnceWith({
			notifications: [
				{
					id: 9100,
					title: M.actualizaciones.avisoTitulo,
					body: M.actualizaciones.avisoDisponible('0.9.0'),
					isExactNotification: false,
					channelId: 'actualizaciones',
					extra: { destino: '/ajustes/actualizaciones' }
				}
			]
		});
	});

	it('avisa que está lista y nunca lanza si falla el plugin', async () => {
		await expect(avisarVersion('0.9.0', 'lista')).resolves.toBe(true);
		expect(dobles.schedule).toHaveBeenCalledExactlyOnceWith({
			notifications: [
				{
					id: 9100,
					title: M.actualizaciones.avisoTitulo,
					body: M.actualizaciones.avisoLista('0.9.0'),
					isExactNotification: false,
					channelId: 'actualizaciones',
					extra: { destino: '/ajustes/actualizaciones' }
				}
			]
		});

		vi.clearAllMocks();
		dobles.checkPermissions.mockRejectedValue(new Error('sin permiso'));
		await expect(avisarVersion('0.9.0', 'lista')).resolves.toBe(false);
		expect(dobles.schedule).not.toHaveBeenCalled();
	});
});
