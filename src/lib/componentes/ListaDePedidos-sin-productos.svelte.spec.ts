import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import type { PedidoListado } from '$lib/datos/consultas';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import ListaDePedidos from './ListaDePedidos.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const AHORA = new Date(2026, 8, 28, 12, 0).getTime();

function pendiente(extra: Partial<PedidoListado> = {}): PedidoListado {
	return {
		id: 'pendiente-1',
		clienteId: 'maria',
		fechaEntrega: '2026-09-29',
		horaEntrega: '',
		lugarEntrega: '',
		envioCentavos: 0,
		pagos: [],
		notas: '',
		estado: 'pendiente',
		creadoEn: 1,
		entregadoEn: null,
		nombreCliente: 'María',
		telefonoCliente: '',
		totalCentavos: 0,
		saldoCentavos: 0,
		cantidadLineas: 0,
		...extra
	};
}

describe('ListaDePedidos sin productos', () => {
	it('sin líneas se oye Falta elegir productos en lugar del total', async () => {
		render(ListaDePedidos, {
			titulo: 'Pendientes',
			pedidos: [pendiente()],
			moneda,
			vacio: 'No hay pedidos pendientes.',
			ahora: AHORA
		});

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega mañana. Falta elegir productos.'
				})
			)
			.toBeInTheDocument();
	});

	it('con una línea a $0.00 dice Total $0.00.', async () => {
		render(ListaDePedidos, {
			titulo: 'Pendientes',
			pedidos: [pendiente({ fechaEntrega: '2026-10-03', cantidadLineas: 1 })],
			moneda,
			vacio: 'No hay pedidos pendientes.',
			ahora: AHORA
		});

		const total = M.pedidos.totalSolo('$0.00');
		const entrega = M.pedidos.entregaCuando('fecha', 'sábado 3 de octubre');
		await expect
			.element(
				page.getByRole('button', {
					name: M.pedidos.fichaDe('María', M.pedidos.detalleDe(entrega, total))
				})
			)
			.toBeInTheDocument();
		expect(document.querySelector('.importe')?.textContent).toBe('$0.00');
		expect(document.querySelector('.nota')?.textContent).toBe('total');
	});
});
