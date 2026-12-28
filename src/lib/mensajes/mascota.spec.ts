import { describe, expect, it } from 'vitest';
import type { EstadoMascota } from '$lib/dominio/mascota';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from './ui';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

const sinPedidos: EstadoMascota = {
	pendientes: 0,
	pasados: 0,
	paraHoy: 0,
	sinFecha: 0,
	proximoDias: null,
	porCobrarCantidad: 0,
	porCobrarCentavos: 0
};

describe('aviso de Miga', () => {
	// La suma deja afuera los pendientes, que en Inicio también dicen lo que falta.
	it('dice que lo que falta cobrar es de pedidos entregados', () => {
		expect(
			M.mascota.aviso({ ...sinPedidos, porCobrarCantidad: 1, porCobrarCentavos: 32000 }, moneda)
		).toBe('No hay pedidos pendientes. Falta cobrar $320.00 de 1 pedido entregado.');
		expect(
			M.mascota.aviso({ ...sinPedidos, porCobrarCantidad: 2, porCobrarCentavos: 5000 }, moneda)
		).toBe('No hay pedidos pendientes. Falta cobrar $50.00 de 2 pedidos entregados.');
	});
});
