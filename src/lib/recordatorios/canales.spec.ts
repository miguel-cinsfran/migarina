import { beforeEach, describe, expect, it, vi } from 'vitest';

const dobles = vi.hoisted(() => ({
	createChannel: vi.fn<(canal: { id: string; sound?: string }) => Promise<void>>(
		async () => undefined
	),
	deleteChannel: vi.fn<(opciones: { id: string }) => Promise<void>>(async () => undefined)
}));

vi.mock('@capacitor/local-notifications', () => ({
	LocalNotifications: {
		createChannel: dobles.createChannel,
		deleteChannel: dobles.deleteChannel
	}
}));

import { SONIDOS_DE_AVISO, prepararCanal, sonidoEfectivo } from './canales';

beforeEach(() => {
	vi.clearAllMocks();
});

describe('SONIDOS_DE_AVISO', () => {
	it('asigna a cada sonido su canal, su archivo y su muestra', () => {
		expect(SONIDOS_DE_AVISO).toEqual({
			agudos: {
				canal: 'recordatorios_miga',
				archivo: 'mascota_aviso.mp3',
				muestra: '/sonidos/mascota_aviso.mp3'
			},
			largo: {
				canal: 'recordatorios_largo',
				archivo: 'aviso_largo.mp3',
				muestra: '/sonidos/miga-maullido-2.mp3'
			},
			cerca: {
				canal: 'recordatorios_cerca',
				archivo: 'aviso_cerca.mp3',
				muestra: '/sonidos/miga-festejo-2.mp3'
			},
			telefono: { canal: 'recordatorios_telefono' }
		});
		expect(SONIDOS_DE_AVISO.telefono).not.toHaveProperty('archivo');
		expect(SONIDOS_DE_AVISO.telefono).not.toHaveProperty('muestra');
	});
});

describe('sonidoEfectivo', () => {
	it('respeta el maullido elegido cuando Miga está puesta', () => {
		expect(sonidoEfectivo('agudos', true)).toBe('agudos');
		expect(sonidoEfectivo('largo', true)).toBe('largo');
		expect(sonidoEfectivo('cerca', true)).toBe('cerca');
		expect(sonidoEfectivo('telefono', true)).toBe('telefono');
	});

	it('usa el sonido del teléfono sin Miga aunque haya un maullido guardado', () => {
		expect(sonidoEfectivo('agudos', false)).toBe('telefono');
		expect(sonidoEfectivo('largo', false)).toBe('telefono');
		expect(sonidoEfectivo('cerca', false)).toBe('telefono');
	});
});

describe('prepararCanal', () => {
	it('crea el canal del teléfono sin sound y borra los otros tres y el viejo', async () => {
		await prepararCanal('telefono');

		expect(dobles.createChannel).toHaveBeenCalledExactlyOnceWith({
			id: 'recordatorios_telefono',
			name: 'Recordatorios',
			importance: 4,
			vibration: true
		});
		expect(dobles.createChannel.mock.calls[0][0]).not.toHaveProperty('sound');
		expect(dobles.deleteChannel.mock.calls.map(([opciones]) => opciones.id).sort()).toEqual([
			'recordatorios',
			'recordatorios_cerca',
			'recordatorios_largo',
			'recordatorios_miga'
		]);
	});

	it('crea el canal del maullido elegido con su archivo y borra los demás', async () => {
		await prepararCanal('largo');

		expect(dobles.createChannel).toHaveBeenCalledExactlyOnceWith({
			id: 'recordatorios_largo',
			name: 'Recordatorios',
			importance: 4,
			sound: 'aviso_largo.mp3',
			vibration: true
		});
		expect(dobles.deleteChannel.mock.calls.map(([opciones]) => opciones.id).sort()).toEqual([
			'recordatorios',
			'recordatorios_cerca',
			'recordatorios_miga',
			'recordatorios_telefono'
		]);
	});

	it('no falla si la plataforma no tiene canales', async () => {
		dobles.deleteChannel.mockRejectedValue(new Error('sin canales'));
		dobles.createChannel.mockRejectedValue(new Error('sin canales'));

		await expect(prepararCanal('agudos')).resolves.toBeUndefined();
	});
});
