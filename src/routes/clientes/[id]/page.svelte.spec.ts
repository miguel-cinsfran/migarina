import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	actualizarCliente,
	crearCliente,
	crearPedido,
	guardarAjustes,
	marcarEntregado
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		listarClientes: (base?: Parameters<typeof original.listarClientes>[0]) => {
			if (!demora.activa) return original.listarClientes(base);
			return new Promise<Awaited<ReturnType<typeof original.listarClientes>>>((resolver) => {
				demora.resolver = () => void original.listarClientes(base).then(resolver);
			});
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

async function guardarCliente(nombre: string, telefono = '5551234567'): Promise<string> {
	return crearCliente(undefined, { nombre, telefono });
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.clientes.clear();
	await db.pedidos.clear();
	await db.lineasDePedido.clear();
	await guardarAjustes(db, { negocio: undefined });
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('ficha de cliente', () => {
	it('no muestra no encontrado hasta que llega la lista, y entonces enfoca el h1', async () => {
		demora.activa = true;
		ruta.params.id = 'inexistente';
		montar();

		expect(document.querySelector('h1')).toBeNull();
		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		demora.resolver?.();
		demora.activa = false;

		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.clientes.noEncontradoTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('con el dato guardado, el h1 dice su nombre y tiene el foco', async () => {
		ruta.params.id = await guardarCliente('Alba');
		const primera = montar();
		await expect.element(page.getByRole('heading', { level: 1, name: 'Alba' })).toBeInTheDocument();
		await primera.unmount();
		vistas.splice(vistas.indexOf(primera), 1);

		montar();
		const titulo = page.getByRole('heading', { level: 1, name: 'Alba' });
		expect(titulo.elements()).toHaveLength(1);
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('con un id que no existe, el h1 de no encontrado tiene el foco', async () => {
		await guardarCliente('Alba');
		ruta.params.id = 'inexistente';
		montar();
		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.clientes.noEncontradoTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
	});

	it('con el foco en otro control, un cambio del nombre en la base actualiza el h1 y no mueve el foco', async () => {
		const id = await guardarCliente('Alba viva');
		ruta.params.id = id;
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Alba viva' }))
			.toBeInTheDocument();
		const enlace = page.getByRole('link', { name: M.clientes.botonEditarDatos }).element();
		enlace.focus();
		expect(document.activeElement).toBe(enlace);

		await actualizarCliente(undefined, id, { nombre: 'Alba nueva', telefono: '5551234567' });

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Alba nueva' }))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(enlace);
	});

	it('los pedidos de la ficha se leen por fecha sin repetir el nombre del cliente', async () => {
		const id = await guardarCliente('María Fernanda Villalba de los Santos');
		await crearPedido(undefined, {
			clienteId: id,
			fechaEntrega: '2099-10-05',
			adelantoCentavos: 0,
			notas: ''
		});
		ruta.params.id = id;
		montar();

		const fila = page.getByRole('button', {
			name: 'Entrega el 5 de octubre de 2099. Falta elegir productos.',
			exact: true
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().textContent).not.toContain('María Fernanda Villalba de los Santos');
	});

	it('un pedido pendiente con saldo no suma en Falta cobrar', async () => {
		const id = await guardarCliente('María');
		const pendiente = await crearPedido(undefined, {
			clienteId: id,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await db.lineasDePedido.add({
			id: `linea-${pendiente}`,
			pedidoId: pendiente,
			tipo: 'receta',
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: 1,
			precioUnitarioCentavos: 10000,
			costoUnitarioCc: null,
			creadoEn: 1
		});
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'María' }))
			.toBeInTheDocument();
		await esperar(() => expect(document.body.textContent).toContain('falta cobrar'));
		expect(document.body.textContent).toContain('$100.00');
		expect(document.body.textContent).not.toContain('Falta cobrar:');
	});

	async function sembrarEntregado(clienteId: string, precioCentavos: number, adelantoCentavos = 0) {
		const id = await crearPedido(undefined, {
			clienteId,
			fechaEntrega: '',
			adelantoCentavos,
			notas: ''
		});
		await db.lineasDePedido.add({
			id: `linea-${id}`,
			pedidoId: id,
			tipo: 'receta',
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: 1,
			precioUnitarioCentavos: precioCentavos,
			costoUnitarioCc: 0,
			creadoEn: 1
		});
		await marcarEntregado(undefined, id, new Date(2026, 11, 20, 12).getTime());
	}

	it('con dos entregados sin cobrar dice la suma, sin deuda calla y el enlace lleva su id', async () => {
		const id = await guardarCliente('María');
		await sembrarEntregado(id, 10000);
		await sembrarEntregado(id, 10000);
		await sembrarEntregado(id, 5000, 5000);
		await crearPedido(undefined, {
			clienteId: id,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		ruta.params.id = id;
		montar();

		await expect.element(page.getByText(M.clientes.faltaCobrar('$200.00'))).toBeInTheDocument();
		const nuevo = page.getByRole('link', { name: M.pedidos.nuevoPedido });
		await expect.element(nuevo).toHaveAttribute('href', `/pedidos/nuevo?cliente=${id}`);
		expect(nuevo.element().classList.contains('boton-principal')).toBe(true);
		const pedidos = document.querySelector('section[aria-label="Pedidos"]')!;
		expect(
			nuevo.element().compareDocumentPosition(pedidos) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING);

		for (const vista of vistas.splice(0)) await vista.unmount();
		await db.pedidos.clear();
		await db.lineasDePedido.clear();
		await sembrarEntregado(id, 5000, 5000);
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'María' }))
			.toBeInTheDocument();
		await esperar(() => expect(document.body.textContent).not.toContain('Falta cobrar'));
	});

	it('al no poder borrar un cliente dice las dos salidas, en plural y en singular', async () => {
		const id = await guardarCliente('María');
		await crearPedido(undefined, {
			clienteId: id,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await crearPedido(undefined, {
			clienteId: id,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		ruta.params.id = id;
		montar();

		await page.getByRole('button', { name: M.clientes.eliminarEtiqueta }).click();
		await expect
			.element(
				page.getByText(
					'María no se puede borrar porque tiene 2 pedidos. Bórralos o cámbiales el cliente.'
				)
			)
			.toBeInTheDocument();

		for (const vista of vistas.splice(0)) await vista.unmount();
		await db.pedidos.clear();
		await crearPedido(undefined, {
			clienteId: id,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		montar();
		await page.getByRole('button', { name: M.clientes.eliminarEtiqueta }).click();
		await expect
			.element(
				page.getByText(
					'María no se puede borrar porque tiene 1 pedido. Bórralo o cámbiale el cliente.'
				)
			)
			.toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		ruta.params.id = await guardarCliente('Alba accesible');
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Alba accesible' }))
			.toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('con teléfono muestra Llamar y Escribir por WhatsApp debajo del teléfono y antes de Nuevo pedido', async () => {
		ruta.params.id = await guardarCliente('Alba', '55 0000 0001');
		montar();

		const telefono = page.getByText(M.clientes.telefonoDe('55 0000 0001'));
		await expect.element(telefono).toBeInTheDocument();
		const llamar = page.getByRole('link', { name: M.clientes.botonLlamar });
		const whatsapp = page.getByRole('link', { name: M.clientes.botonEscribirWhatsApp });
		const nuevo = page.getByRole('link', { name: M.pedidos.nuevoPedido });
		await expect.element(llamar).toHaveAttribute('href', 'tel:+525500000001');
		await expect.element(whatsapp).toHaveAttribute('href', 'https://wa.me/525500000001');
		await expect.element(nuevo).toBeInTheDocument();
		expect(vaAntes(telefono.element(), llamar.element())).toBe(true);
		expect(vaAntes(llamar.element(), whatsapp.element())).toBe(true);
		expect(vaAntes(whatsapp.element(), nuevo.element())).toBe(true);
	});

	it('un cliente de Paraguay usa el país del negocio con la opción apagada y el suyo al encenderla', async () => {
		const id = await crearCliente(undefined, {
			nombre: 'Alba',
			telefono: '900000001',
			pais: 'PY'
		});
		await guardarAjustes(db, {
			negocio: { nombre: '', comoPagar: '', pais: 'MX', otrosPaises: false }
		});
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByRole('link', { name: M.clientes.botonLlamar }))
			.toHaveAttribute('href', 'tel:900000001');
		expect(page.getByRole('link', { name: M.clientes.botonEscribirWhatsApp }).elements()).toEqual(
			[]
		);

		for (const vista of vistas.splice(0)) await vista.unmount();
		await guardarAjustes(db, {
			negocio: { nombre: '', comoPagar: '', pais: 'MX', otrosPaises: true }
		});
		montar();

		await expect
			.element(page.getByRole('link', { name: M.clientes.botonLlamar }))
			.toHaveAttribute('href', 'tel:+595900000001');
		await expect
			.element(page.getByRole('link', { name: M.clientes.botonEscribirWhatsApp }))
			.toHaveAttribute('href', 'https://wa.me/595900000001');
	});

	it('editar con la opción apagada conserva el país que tenía el cliente', async () => {
		const id = await crearCliente(undefined, {
			nombre: 'Alba',
			telefono: '900000001',
			pais: 'PY'
		});
		await guardarAjustes(db, {
			negocio: { nombre: '', comoPagar: '', pais: 'MX', otrosPaises: false }
		});
		await actualizarCliente(undefined, id, { nombre: 'Alba', telefono: '900000001' });
		await guardarAjustes(db, {
			negocio: { nombre: '', comoPagar: '', pais: 'MX', otrosPaises: true }
		});
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByRole('link', { name: M.clientes.botonLlamar }))
			.toHaveAttribute('href', 'tel:+595900000001');
	});
});

function vaAntes(primero: Element, segundo: Element): boolean {
	return Boolean(primero.compareDocumentPosition(segundo) & Node.DOCUMENT_POSITION_FOLLOWING);
}
