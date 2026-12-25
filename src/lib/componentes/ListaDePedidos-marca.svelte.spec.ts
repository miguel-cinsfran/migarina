import '../../app.css';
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
		fechaEntrega: '2026-10-03',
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
		totalCentavos: 92850,
		saldoCentavos: 72850,
		cantidadLineas: 1,
		...extra
	};
}

function propiedades(extra: Record<string, unknown> = {}) {
	return {
		titulo: 'Pendientes',
		pedidos: [pendiente()],
		moneda,
		vacio: 'No hay pedidos pendientes.',
		ahora: AHORA,
		...extra
	};
}

describe('marcas de entrega en ListaDePedidos', () => {
	it('marca el pendiente atrasado con Atrasado y tono error, y el de hoy con Hoy y tono aviso', async () => {
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [
					pendiente({ id: 'atrasado', fechaEntrega: '2026-09-27' }),
					pendiente({ id: 'hoy', fechaEntrega: '2026-09-28' })
				]
			})
		);

		const marcas = [...document.querySelectorAll('.marca')] as HTMLElement[];
		expect(marcas.map((marca) => marca.textContent)).toEqual(['Atrasado', 'Hoy']);
		expect(marcas[0].className).toContain('error');
		expect(marcas[1].className).toContain('aviso');
		expect(getComputedStyle(marcas[0]).color).toBe(getComputedStyle(marcas[0]).borderTopColor);
	});

	it('no marca mañana, entregado ni sin fecha', async () => {
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [
					pendiente({ id: 'manana', fechaEntrega: '2026-09-29' }),
					{
						...pendiente({ id: 'entregado', fechaEntrega: '2026-09-27' }),
						estado: 'entregado',
						entregadoEn: AHORA
					},
					pendiente({ id: 'sin-fecha', fechaEntrega: '' })
				]
			})
		);

		await expect.element(page.getByRole('button', { name: /Entrega mañana/ })).toBeInTheDocument();
		expect(document.querySelectorAll('.marca')).toHaveLength(0);
	});

	it('no cambia el nombre accesible de la fila por la marca', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ fechaEntrega: '2026-09-27' })] }));

		await expect
			.element(
				page.getByRole('button', {
					name: M.pedidos.fichaDe(
						'María',
						M.pedidos.detalleDe(
							M.pedidos.entregaCuando('atrasado', '27 de septiembre'),
							M.pedidos.totalYCobro('$928.50', '$728.50')
						)
					),
					exact: true
				})
			)
			.toBeInTheDocument();
		expect(document.querySelector('.marca')?.textContent).toBe('Atrasado');
	});

	it('con conMiga falso muestra el estado vacío sin dibujo', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [], conMiga: false }));

		await expect.element(page.getByText('No hay pedidos pendientes.')).toBeInTheDocument();
		expect(document.querySelector('svg.gata')).toBeNull();
	});
});
