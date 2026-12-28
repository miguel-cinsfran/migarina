import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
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
		pagos: [{ id: 'pago-1', montoCentavos: 20000, fecha: 2 }],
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

function entregado(extra: Partial<PedidoListado> = {}): PedidoListado {
	return {
		id: 'entregado-1',
		clienteId: 'maria',
		fechaEntrega: '2026-09-20',
		horaEntrega: '',
		lugarEntrega: '',
		envioCentavos: 0,
		pagos: [],
		notas: '',
		estado: 'entregado',
		creadoEn: 1,
		entregadoEn: new Date(2026, 8, 28).getTime(),
		nombreCliente: 'María',
		telefonoCliente: '',
		totalCentavos: 85200,
		saldoCentavos: 85200,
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

describe('ListaDePedidos', () => {
	it('muestra el pendiente con cliente, fecha, total y saldo', async () => {
		render(ListaDePedidos, propiedades());

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega el sábado 3 de octubre. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
		await expect.element(page.getByText('María', { exact: true })).toBeInTheDocument();
	});

	it('dice la hora en los pendientes y no en los entregados', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ horaEntrega: '15:30' })] }));

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega el sábado 3 de octubre a las 3:30 de la tarde. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
	});

	it('con total 0 dice solo Total $0.00.', async () => {
		render(
			ListaDePedidos,
			propiedades({ pedidos: [pendiente({ totalCentavos: 0, saldoCentavos: 0 })] })
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega el sábado 3 de octubre. Total $0.00.'
				})
			)
			.toBeInTheDocument();
	});

	it('dice Sin cliente cuando el pendiente no tiene', async () => {
		render(
			ListaDePedidos,
			propiedades({ pedidos: [pendiente({ clienteId: null, nombreCliente: null })] })
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'Sin cliente. Entrega el sábado 3 de octubre. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
	});

	it('dice sin fecha de entrega cuando el pendiente no tiene', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ fechaEntrega: '' })] }));

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Sin fecha de entrega. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
	});

	it('muestra el entregado con su fecha real', async () => {
		render(
			ListaDePedidos,
			propiedades({
				titulo: 'Entregados',
				pedidos: [entregado({ saldoCentavos: 0 })],
				vacio: 'No hay pedidos entregados.'
			})
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entregado el 28 de septiembre. Total $852.00, cobrado.'
				})
			)
			.toBeInTheDocument();
	});

	it('muestra el entregado sin cliente', async () => {
		render(
			ListaDePedidos,
			propiedades({
				titulo: 'Entregados',
				pedidos: [entregado({ saldoCentavos: 0, clienteId: null, nombreCliente: null })],
				vacio: 'No hay pedidos entregados.'
			})
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'Sin cliente. Entregado el 28 de septiembre. Total $852.00, cobrado.'
				})
			)
			.toBeInTheDocument();
	});

	it('con saldo muestra el entregado con lo que falta cobrar', async () => {
		render(
			ListaDePedidos,
			propiedades({
				titulo: 'Por cobrar',
				pedidos: [entregado()],
				vacio: 'No hay pedidos entregados.'
			})
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entregado el 28 de septiembre. Total $852.00, falta cobrar $852.00.'
				})
			)
			.toBeInTheDocument();
	});

	it('con saldo dice Sin cliente cuando el entregado no tiene', async () => {
		render(
			ListaDePedidos,
			propiedades({
				titulo: 'Por cobrar',
				pedidos: [entregado({ clienteId: null, nombreCliente: null })],
				vacio: 'No hay pedidos entregados.'
			})
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'Sin cliente. Entregado el 28 de septiembre. Total $852.00, falta cobrar $852.00.'
				})
			)
			.toBeInTheDocument();
	});

	it('sin saldo el entregado no nombra lo que falta cobrar', async () => {
		render(
			ListaDePedidos,
			propiedades({
				titulo: 'Entregados',
				pedidos: [entregado({ saldoCentavos: 0 })],
				vacio: 'No hay pedidos entregados.'
			})
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entregado el 28 de septiembre. Total $852.00, cobrado.'
				})
			)
			.toBeInTheDocument();
	});

	it('muestra a la derecha el saldo con la nota falta cobrar', async () => {
		render(ListaDePedidos, propiedades());

		expect(document.querySelector('.importe')?.textContent).toBe('$728.50');
		expect(document.querySelector('.nota')?.textContent).toBe('falta cobrar');
		expect(document.querySelector('.importe')?.classList.contains('cifra')).toBe(true);
		await expect.element(page.getByText('falta cobrar', { exact: true })).toBeInTheDocument();
	});

	it('sin saldo muestra a la derecha el total con la nota cobrado', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ saldoCentavos: 0 })] }));

		expect(document.querySelector('.importe')?.textContent).toBe('$928.50');
		expect(document.querySelector('.nota')?.textContent).toBe('cobrado');
	});

	it('con total cero muestra el total con la nota total', async () => {
		render(
			ListaDePedidos,
			propiedades({ pedidos: [pendiente({ totalCentavos: 0, saldoCentavos: 0 })] })
		);

		expect(document.querySelector('.importe')?.textContent).toBe('$0.00');
		expect(document.querySelector('.nota')?.textContent).toBe('total');
	});

	it('sin productos no muestra importe ni nota', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ cantidadLineas: 0 })] }));

		expect(document.querySelector('.importe')).toBeNull();
		expect(document.querySelector('.nota')).toBeNull();
	});

	it('con cliente el detalle dice solo cuándo se entrega sin repetir Atrasado ni Hoy', async () => {
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [
					pendiente({
						id: 'atrasado',
						fechaEntrega: '2026-09-27',
						horaEntrega: '15:30'
					}),
					pendiente({ id: 'hoy', fechaEntrega: '2026-09-28', horaEntrega: '16:30' })
				]
			})
		);

		const detalles = [...document.querySelectorAll('.detalle')].map(
			(detalle) => detalle.textContent
		);
		expect(document.querySelectorAll('.marca')).toHaveLength(2);
		expect(detalles).toEqual(['Era el 27 de septiembre', '4:30\u00a0p.\u00a0m.']);
	});

	it('con cliente y sin productos el detalle dice cuándo se entrega y que falta elegir productos', () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ cantidadLineas: 0 })] }));

		expect(document.querySelector('.detalle')?.textContent).toBe(
			'Sábado 3 de octubre. Falta elegir productos.'
		);
	});

	it('sin cliente no dibuja marca ni detalle cuando tiene productos', () => {
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [pendiente({ nombreCliente: 'Ana Pérez', fechaEntrega: '2026-09-27' })],
				conCliente: false
			})
		);

		expect(document.querySelectorAll('.marca')).toHaveLength(0);
		expect(document.querySelector('.detalle')).toBeNull();
		expect(document.querySelector('.importe')?.textContent).toBe('$728.50');
		expect(document.querySelector('.nota')?.textContent).toBe('falta cobrar');
	});

	it('sin cliente el detalle solo aparece sin productos con Falta elegir productos', () => {
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [pendiente({ nombreCliente: 'Ana Pérez', cantidadLineas: 0 })],
				conCliente: false
			})
		);

		expect(document.querySelector('.detalle')?.textContent).toBe('Falta elegir productos.');
		expect(document.querySelector('.importe')).toBeNull();
		expect(document.querySelectorAll('.marca')).toHaveLength(0);
	});

	it('avisa cuando no hay pendientes', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [] }));

		await expect.element(page.getByText('No hay pedidos pendientes.')).toBeInTheDocument();
		await expect.element(page.getByRole('region', { name: 'Pendientes' })).toBeInTheDocument();
		const dibujo = document.querySelector('svg.gata');
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
	});

	it('avisa cuando no hay entregados', async () => {
		render(
			ListaDePedidos,
			propiedades({ titulo: 'Entregados', pedidos: [], vacio: 'No hay pedidos entregados.' })
		);

		await expect.element(page.getByText('No hay pedidos entregados.')).toBeInTheDocument();
		await expect.element(page.getByRole('region', { name: 'Entregados' })).toBeInTheDocument();
		const dibujo = document.querySelector('svg.gata');
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
	});

	it('cada fila es un botón con la ficha como nombre', async () => {
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [
					pendiente({ id: 'primero', fechaEntrega: '2026-10-03' }),
					pendiente({ id: 'segundo', fechaEntrega: '2026-10-10' })
				]
			})
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega el sábado 3 de octubre. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega el 10 de octubre. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
	});

	it('el botón del pendiente sin fecha y del entregado lleva la ficha', async () => {
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [
					pendiente({ id: 'sin-fecha', fechaEntrega: '' }),
					entregado({ id: 'viejo', saldoCentavos: 0 })
				]
			})
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Sin fecha de entrega. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entregado el 28 de septiembre. Total $852.00, cobrado.'
				})
			)
			.toBeInTheDocument();
	});

	it('el botón sin cliente dice Sin cliente', async () => {
		render(
			ListaDePedidos,
			propiedades({ pedidos: [pendiente({ clienteId: null, nombreCliente: null })] })
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'Sin cliente. Entrega el sábado 3 de octubre. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
	});

	it('sin el nombre del cliente, el entregado empieza por la fecha y no repite el nombre', async () => {
		const fecha = '28 de septiembre';
		const cobro = M.pedidos.totalYCobro('$852.00', null);
		const entrega = M.pedidos.entregadoEl(fecha);
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [entregado({ nombreCliente: 'Ana Pérez', saldoCentavos: 0 })],
				conCliente: false
			})
		);

		const fila = page.getByRole('button', {
			name: M.pedidos.detalleDe(entrega, cobro),
			exact: true
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().textContent).not.toContain('Ana Pérez');
		await expect
			.element(page.getByText(M.pedidos.tituloEntregado(fecha), { exact: true }))
			.toBeInTheDocument();
		await expect.element(page.getByText('$852.00', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('cobrado', { exact: true })).toBeInTheDocument();
	});

	it('sin el nombre del cliente, el entregado con saldo dice lo que falta cobrar', async () => {
		const fecha = '28 de septiembre';
		const cobro = M.pedidos.totalYCobro('$852.00', '$852.00');
		const entrega = M.pedidos.entregadoEl(fecha);
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [entregado({ nombreCliente: 'Ana Pérez' })],
				conCliente: false
			})
		);

		const fila = page.getByRole('button', {
			name: M.pedidos.detalleDe(entrega, cobro),
			exact: true
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().textContent).not.toContain('Ana Pérez');
		await expect
			.element(page.getByText(M.pedidos.tituloEntregado(fecha), { exact: true }))
			.toBeInTheDocument();
		await expect.element(page.getByText('$852.00', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('falta cobrar', { exact: true })).toBeInTheDocument();
	});

	it('sin el nombre del cliente, el pendiente con fecha empieza por la fecha', async () => {
		const entrega = M.pedidos.entregaCuando('fecha', 'sábado 3 de octubre');
		const cobro = M.pedidos.totalYCobro('$928.50', '$728.50');
		render(
			ListaDePedidos,
			propiedades({ pedidos: [pendiente({ nombreCliente: 'Ana Pérez' })], conCliente: false })
		);

		const fila = page.getByRole('button', {
			name: M.pedidos.detalleDe(entrega, cobro),
			exact: true
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().textContent).not.toContain('Ana Pérez');
		await expect.element(page.getByText(entrega.slice(0, -1), { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('$728.50', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('falta cobrar', { exact: true })).toBeInTheDocument();
	});

	it('sin el nombre del cliente, el pendiente sin fecha empieza por Sin fecha de entrega', async () => {
		const cobro = M.pedidos.totalYCobro('$928.50', '$728.50');
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [pendiente({ nombreCliente: 'Ana Pérez', fechaEntrega: '' })],
				conCliente: false
			})
		);

		const fila = page.getByRole('button', {
			name: M.pedidos.detalleDe(M.pedidos.sinFecha, cobro),
			exact: true
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().textContent).not.toContain('Ana Pérez');
		await expect
			.element(page.getByText(M.pedidos.tituloSinFecha, { exact: true }))
			.toBeInTheDocument();
		await expect.element(page.getByText('$728.50', { exact: true })).toBeInTheDocument();
		await expect.element(page.getByText('falta cobrar', { exact: true })).toBeInTheDocument();
	});

	it('sin la prop, el nombre accesible sigue empezando por el cliente', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ nombreCliente: 'Ana Pérez' })] }));

		const fila = page.getByRole('button', {
			name: M.pedidos.fichaDe(
				'Ana Pérez',
				M.pedidos.detalleDe(
					M.pedidos.entregaCuando('fecha', 'sábado 3 de octubre'),
					M.pedidos.totalYCobro('$928.50', '$728.50')
				)
			),
			exact: true
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().getAttribute('aria-label')?.startsWith('Ana Pérez')).toBe(true);
	});

	it('un pedido para hoy dice Entrega hoy', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ fechaEntrega: '2026-09-28' })] }));

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega hoy. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
	});

	it('un pedido para mañana dice Entrega mañana', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ fechaEntrega: '2026-09-29' })] }));

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega mañana. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
	});

	it('un pedido atrasado dice que está atrasado y de cuándo era', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ fechaEntrega: '2026-09-27' })] }));

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Atrasado, era el 27 de septiembre. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
	});

	it('un pedido dentro de la semana dice el día de la semana', async () => {
		render(ListaDePedidos, propiedades({ pedidos: [pendiente({ fechaEntrega: '2026-10-04' })] }));

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega el domingo 4 de octubre. Total $928.50, falta cobrar $728.50.'
				})
			)
			.toBeInTheDocument();
	});
	it('un pedido ya cobrado dice cobrado, no falta cobrar $0.00', async () => {
		render(
			ListaDePedidos,
			propiedades({
				pedidos: [
					pendiente({ pagos: [{ id: 'p', montoCentavos: 92850, fecha: 2 }], saldoCentavos: 0 })
				]
			})
		);

		await expect
			.element(
				page.getByRole('button', {
					name: 'María. Entrega el sábado 3 de octubre. Total $928.50, cobrado.'
				})
			)
			.toBeInTheDocument();
	});

	it('sin título no dibuja el h2 y conserva el nombre de la sección', async () => {
		render(ListaDePedidos, propiedades({ sinTitulo: true }));

		expect(page.getByRole('heading', { level: 2 }).elements()).toEqual([]);
		await expect.element(page.getByRole('region', { name: 'Pendientes' })).toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(
			ListaDePedidos,
			propiedades({ pedidos: [pendiente(), entregado({ saldoCentavos: 0 })] })
		);

		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
