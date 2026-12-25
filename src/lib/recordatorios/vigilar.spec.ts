import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '$lib/datos/db';
import { esperar } from '$lib/pruebas/esperar';

const visibilidad = vi.hoisted(() => {
	const escuchas = new Set<() => void>();
	return {
		visibilityState: 'visible' as DocumentVisibilityState,
		addEventListener: vi.fn((_tipo: string, fn: () => void) => {
			escuchas.add(fn);
		}),
		removeEventListener: vi.fn((_tipo: string, fn: () => void) => {
			escuchas.delete(fn);
		})
	};
});

const schedule = vi.hoisted(() =>
	vi.fn(async (opciones: { notifications: unknown[] }) => opciones)
);
const cancel = vi.hoisted(() => vi.fn(async () => undefined));
const getPending = vi.hoisted(() => vi.fn(async () => ({ notifications: [] as { id: number }[] })));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
vi.mock('@capacitor/local-notifications', () => ({
	LocalNotifications: {
		getPending,
		cancel,
		checkPermissions: async () => ({ display: 'granted' }),
		deleteChannel: async () => undefined,
		createChannel: async () => undefined,
		schedule
	}
}));

import { vigilarRecordatorios } from './recordatorios';

const ajustes = {
	id: 1 as const,
	moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
	recargoPorciento: 0,
	sonidos: true,
	recordatorios: { entregas: true, cobros: true, respaldo: false }
};

async function sembrar() {
	await db.ajustes.put(ajustes);
	await db.clientes.add({ id: 'c1', nombre: 'María', telefono: '', creadoEn: 1 });
	await db.pedidos.add({
		id: 'p1',
		clienteId: 'c1',
		fechaEntrega: '2026-03-11',
		horaEntrega: '',
		lugarEntrega: '',
		envioCentavos: 0,
		pagos: [],
		notas: '',
		estado: 'pendiente',
		creadoEn: 1,
		entregadoEn: null
	});
	await db.lineasDePedido.add({
		id: 'l1',
		pedidoId: 'p1',
		tipo: 'receta',
		refId: 'galletas',
		nombre: 'Galletas',
		cantidad: 1,
		precioUnitarioCentavos: 1000,
		costoUnitarioCc: 0,
		creadoEn: 1
	});
}

beforeEach(async () => {
	await Promise.all([
		db.ajustes.clear(),
		db.clientes.clear(),
		db.pedidos.clear(),
		db.lineasDePedido.clear()
	]);
	vi.useFakeTimers({ toFake: ['Date'] });
	vi.setSystemTime(new Date(2026, 2, 10, 12, 0, 0));
	vi.clearAllMocks();
	vi.stubGlobal('document', visibilidad);
	await sembrar();
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('vigilarRecordatorios con listarPedidos', () => {
	it('cambiar una línea o el nombre de un cliente vuelve a programar', async () => {
		const cortar = vigilarRecordatorios();
		await esperar(() => expect(schedule).toHaveBeenCalledOnce());

		await db.lineasDePedido.update('l1', { cantidad: 2 });
		await esperar(() => expect(schedule).toHaveBeenCalledTimes(2));

		await db.clientes.update('c1', { nombre: 'Ana' });
		await esperar(() => expect(schedule).toHaveBeenCalledTimes(3));
		const avisos = schedule.mock.calls[2][0].notifications as { body: string }[];
		expect(avisos.some((aviso) => aviso.body.includes('Ana'))).toBe(true);

		cortar();
	});
});
