import 'fake-indexeddb/auto';
import '../../../app.css';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarLinea,
	agregarLineaDePedido,
	crearCliente,
	crearIngrediente,
	crearPedido,
	crearReceta,
	guardarAjustes,
	marcarEntregado,
	obtenerPedido,
	registrarPago
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const tituloInicial = document.title;
const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		obtenerPedido: (base?: Parameters<typeof original.obtenerPedido>[0], id?: string) => {
			if (!demora.activa) return original.obtenerPedido(base, id!);
			return new Promise<Awaited<ReturnType<typeof original.obtenerPedido>>>((resolver) => {
				demora.resolver = () => void original.obtenerPedido(base, id!).then(resolver);
			});
		}
	};
});

const vistas: ReturnType<typeof render>[] = [];

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	vi.useRealTimers();
	await db.pedidos.clear();
	await db.clientes.clear();
	await db.lineasDePedido.clear();
	await db.ingredientes.clear();
	await db.cambiosDePrecio.clear();
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	await guardarAjustes(db, { negocio: undefined });
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.mocked(goto).mockClear();
	document.title = tituloInicial;
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('título de la ficha de pedido', () => {
	it('muestra el título genérico mientras carga', async () => {
		const clienteId = await crearCliente(undefined, { nombre: 'Ana Pérez', telefono: '' });
		ruta.params.id = await crearPedido(undefined, {
			clienteId,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		document.title = 'Otra pantalla';
		demora.activa = true;
		montar();

		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		expect(document.title).toBe(M.pedidos.detalleTituloDefecto);

		demora.resolver?.();
		demora.activa = false;
		await esperar(() => expect(document.title).toBe(M.pedidos.tituloDe('Ana Pérez')));
	});

	it('muestra el título de no encontrado al terminar la carga si el id no existe', async () => {
		ruta.params.id = 'inexistente';
		document.title = 'Otra pantalla';
		montar();

		await enDocumento(page.getByRole('heading', { level: 1, name: M.pedidos.noEncontradoTitulo }));
		expect(document.title).toBe(M.pedidos.noEncontradoTitulo);
	});

	it('muestra el título del pedido cuando existe', async () => {
		const clienteId = await crearCliente(undefined, { nombre: 'Ana Pérez', telefono: '' });
		ruta.params.id = await crearPedido(undefined, {
			clienteId,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		document.title = 'Otra pantalla';
		montar();

		const titulo = M.pedidos.tituloDe('Ana Pérez');
		await enDocumento(page.getByRole('heading', { level: 1, name: titulo }));
		expect(document.title).toBe(titulo);
	});
});

describe('resumen de la ficha de pedido', () => {
	it('destaca el total entre la entrega y lo cobrado', async () => {
		const clienteId = await crearCliente(undefined, { nombre: 'Ana Pérez', telefono: '' });
		ruta.params.id = await sembrarPedido({ clienteId });
		montar();

		const total = page.getByText('Total: $20.00');
		const entrega = page.getByText(M.pedidos.sinFecha);
		const cobro = page.getByText(M.pedidos.saldo('$20.00'));
		await expect.element(total).toBeInTheDocument();
		await expect.element(entrega).toBeInTheDocument();
		await expect.element(cobro).toBeInTheDocument();

		const destacado = total.element().closest('p.precio-destacado');
		expect(destacado).toBeTruthy();
		expect(total.element()).toBe(destacado!.querySelector('span.texto-encima'));
		expect(
			entrega.element().compareDocumentPosition(destacado!) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		expect(
			destacado!.compareDocumentPosition(cobro.element()) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		expect(getComputedStyle(cobro.element().closest('p')!).fontWeight).toBe('600');
	});

	it('agrupa el total y lo que falta cobrar en .grupo-de-precio', async () => {
		const clienteId = await crearCliente(undefined, { nombre: 'Ana Pérez', telefono: '' });
		ruta.params.id = await sembrarPedido({ clienteId });
		montar();

		const total = page.getByText('Total: $20.00');
		const cobro = page.getByText(M.pedidos.saldo('$20.00'));
		await expect.element(total).toBeInTheDocument();
		await expect.element(cobro).toBeInTheDocument();

		const destacado = total.element().closest('p.precio-destacado')!;
		const grupo = destacado.parentElement!;
		expect(grupo.classList.contains('grupo-de-precio')).toBe(true);
		expect(cobro.element().closest('p')!.parentElement).toBe(grupo);
	});
});

async function enDocumento(localizador: Parameters<typeof expect.element>[0]) {
	await expect.element(localizador).toBeInTheDocument();
}

function vaAntes(primero: Element, segundo: Element): boolean {
	return Boolean(primero.compareDocumentPosition(segundo) & Node.DOCUMENT_POSITION_FOLLOWING);
}

function encabezados(): string[] {
	return [...document.querySelectorAll('h1, h2')].map((titulo) => titulo.textContent ?? '');
}

async function sembrarPedido(
	opciones: {
		clienteId?: string | null;
		fechaEntrega?: string;
		horaEntrega?: string;
		lugarEntrega?: string;
		envioCentavos?: number;
		adelantoCentavos?: number;
		notas?: string;
		entregado?: boolean;
		sinLineas?: boolean;
	} = {}
): Promise<string> {
	const id = await crearPedido(undefined, {
		clienteId: opciones.clienteId ?? null,
		fechaEntrega: opciones.fechaEntrega ?? '',
		horaEntrega: opciones.horaEntrega ?? '',
		lugarEntrega: opciones.lugarEntrega ?? '',
		envioCentavos: opciones.envioCentavos ?? 0,
		adelantoCentavos: opciones.adelantoCentavos ?? 0,
		notas: opciones.notas ?? ''
	});
	if (!opciones.sinLineas)
		await db.lineasDePedido.add({
			id: `linea-${id}`,
			pedidoId: id,
			tipo: 'receta',
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: 2,
			precioUnitarioCentavos: 1000,
			costoUnitarioCc: null,
			creadoEn: 1
		});
	if (opciones.entregado)
		await marcarEntregado(undefined, id, new Date(2026, 11, 20, 12).getTime());
	return id;
}

describe('orden de la ficha de pedido', () => {
	it('en pendiente pone entrega, total, cobro, acción, Lo que lleva, notas, Cuentas y Más acciones', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 23, 12));
		ruta.params.id = await sembrarPedido({
			fechaEntrega: '2026-12-23',
			adelantoCentavos: 500,
			notas: 'Sin azúcar'
		});
		montar();

		await enDocumento(page.getByRole('heading', { level: 2, name: M.pedidos.accionesTitulo }));
		expect(encabezados()).toEqual([
			M.pedidos.tituloDe(null),
			M.pedidos.lineasTitulo,
			M.pedidos.cuentasTitulo,
			M.pedidos.accionesTitulo
		]);
		const entrega = page.getByText(M.pedidos.entregaCuando('hoy', '23 de diciembre')).element();
		const destacado = document.querySelector('p.precio-destacado')!;
		const cobro = page.getByText(M.pedidos.saldo('$15.00')).element();
		const accion = document.querySelector('.boton-principal')!;
		const lineas = document.querySelector('section[aria-labelledby="lineas-de-la-ficha"]')!;
		const notas = page.getByText(M.pedidos.notas('Sin azúcar')).element();
		const cuentas = document.querySelector('section[aria-labelledby="cuentas-del-pedido"]')!;
		const acciones = document.querySelector('section[aria-labelledby="acciones-del-pedido"]')!;
		const enOrden = [entrega, destacado, cobro, accion, lineas, notas, cuentas, acciones];
		for (let i = 1; i < enOrden.length; i++) expect(vaAntes(enOrden[i - 1], enOrden[i])).toBe(true);
		expect(accion.textContent?.trim()).toBe(M.pedidos.botonEntregado);
		expect(document.querySelectorAll('.boton-principal')).toHaveLength(1);

		const encabezadoLineas = [...lineas.querySelector('.encabezado')!.querySelectorAll('h2, a')];
		expect(encabezadoLineas.map((nodo) => nodo.tagName)).toEqual(['H2', 'A']);
		const editar = page.getByRole('link', { name: M.pedidos.botonEditarProductos, exact: true });
		await expect.element(editar).toHaveAttribute('href', `/pedidos/${ruta.params.id}/productos`);
		expect(cuentas.textContent).toContain(M.pedidos.cobrado('$5.00'));
		const cobrar = page.getByRole('link', { name: M.pedidos.botonRegistrarCobro });
		await expect.element(cobrar).toHaveAttribute('href', `/pedidos/${ruta.params.id}/cobros`);
		expect(cuentas.textContent).toContain(M.pedidos.ganancia('$0.00'));
		expect(cuentas.textContent).toContain(M.ventas.sinCosto(1));
		expect(
			[...acciones.querySelectorAll('a, button')].map((nodo) => nodo.textContent?.trim())
		).toEqual([
			M.pedidos.botonCompartir,
			M.pedidos.botonRepetir,
			M.pedidos.botonEditarDatos,
			M.pedidos.eliminarEtiqueta
		]);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('dice la hora, el lugar y el envío, y al entregar con Sí, cobrado cobra el saldo con envío', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 23, 12));
		ruta.params.id = await crearPedido(undefined, {
			clienteId: null,
			fechaEntrega: '2026-12-23',
			horaEntrega: '15:30',
			lugarEntrega: 'Mercado Central',
			envioCentavos: 4000,
			adelantoCentavos: 0,
			notas: ''
		});
		await db.lineasDePedido.add({
			id: 'linea-envio',
			pedidoId: ruta.params.id,
			tipo: 'receta',
			refId: 'galletas',
			nombre: 'Galletas',
			cantidad: 2,
			precioUnitarioCentavos: 10000,
			costoUnitarioCc: 800000,
			creadoEn: 1
		});
		await registrarPago(undefined, ruta.params.id, { montoCentavos: 10000, fecha: 2 });
		await registrarPago(undefined, ruta.params.id, { montoCentavos: 5000, fecha: 3 });
		montar();

		await enDocumento(page.getByRole('heading', { level: 2, name: M.pedidos.accionesTitulo }));
		await expect
			.element(page.getByText('Entrega hoy a las 3:30 de la tarde. Lugar: Mercado Central.'))
			.toBeInTheDocument();
		await expect.element(page.getByText('Total: $240.00')).toBeInTheDocument();
		await expect.element(page.getByText(M.pedidos.saldo('$90.00'))).toBeInTheDocument();
		const cuentas = document.querySelector('section[aria-labelledby="cuentas-del-pedido"]');
		expect(cuentas?.textContent).toContain('Envío: $40.00.');
		expect(cuentas?.textContent).toContain('Ganancia: $40.00.');

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();
		await page.getByRole('button', { name: M.pedidos.botonSiCobrado }).click();
		await expect
			.element(page.getByRole('button', { name: M.pedidos.botonPendiente }))
			.toBeInTheDocument();
		expect((await obtenerPedido(undefined, ruta.params.id))?.pagos).toMatchObject([
			{ montoCentavos: 10000 },
			{ montoCentavos: 5000 },
			{ montoCentavos: 9000 }
		]);
	});

	it('en entregado con saldo dice cuándo se entregó, Registrar cobro y las acciones al final', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 23, 12));
		ruta.params.id = await sembrarPedido({ adelantoCentavos: 500, entregado: true });
		montar();

		await enDocumento(page.getByRole('heading', { level: 2, name: M.pedidos.accionesTitulo }));
		expect(encabezados()).toEqual([
			M.pedidos.tituloDe(null),
			M.pedidos.lineasTitulo,
			M.pedidos.cuentasTitulo,
			M.pedidos.accionesTitulo
		]);
		const entrega = page.getByText(M.pedidos.entregadoEl('20 de diciembre')).element();
		const destacado = document.querySelector('p.precio-destacado')!;
		const cobro = page.getByText(M.pedidos.saldo('$15.00')).element();
		const accion = document.querySelector('.boton-principal')!;
		const lineas = document.querySelector('section[aria-labelledby="lineas-de-la-ficha"]')!;
		const cuentas = document.querySelector('section[aria-labelledby="cuentas-del-pedido"]')!;
		const acciones = document.querySelector('section[aria-labelledby="acciones-del-pedido"]')!;
		const enOrden = [entrega, destacado, cobro, accion, lineas, cuentas, acciones];
		for (let i = 1; i < enOrden.length; i++) expect(vaAntes(enOrden[i - 1], enOrden[i])).toBe(true);
		expect(accion.textContent?.trim()).toBe(M.pedidos.botonRegistrarCobro);
		expect(accion.getAttribute('href')).toBe(`/pedidos/${ruta.params.id}/cobros`);
		expect(document.querySelectorAll('.boton-principal')).toHaveLength(1);
		const editar = page.getByRole('link', { name: M.pedidos.botonEditarProductos, exact: true });
		await expect.element(editar).toHaveAttribute('href', `/pedidos/${ruta.params.id}/productos`);
		expect(document.body.textContent).not.toContain('Estado:');
		expect(
			[...acciones.querySelectorAll('a, button')].map((nodo) => nodo.textContent?.trim())
		).toEqual([
			M.pedidos.botonCompartir,
			M.pedidos.botonRepetir,
			M.pedidos.botonEditarDatos,
			M.pedidos.botonPendiente,
			M.pedidos.eliminarEtiqueta
		]);
		const volver = page.getByRole('button', { name: M.pedidos.botonPendiente }).element();
		expect(volver.querySelector('svg[data-gesto="reloj"]')).not.toBeNull();
		expect(volver.querySelector('svg[data-gesto="chevron-derecha"]')).toBeNull();
	});

	it('en Cuentas Cobrado, Envío y Ganancia van seguidos y el enlace de cobros va después', async () => {
		ruta.params.id = await sembrarPedido({ envioCentavos: 4000, adelantoCentavos: 500 });
		montar();

		await enDocumento(page.getByRole('heading', { level: 2, name: M.pedidos.cuentasTitulo }));
		const cuentas = document.querySelector('section[aria-labelledby="cuentas-del-pedido"]')!;
		const cobrado = page.getByText(M.pedidos.cobrado('$5.00')).element();
		const envio = page.getByText(M.pedidos.envio('$40.00')).element();
		const ganancia = page.getByText(M.pedidos.ganancia('$0.00')).element();
		const cobrar = page.getByRole('link', { name: M.pedidos.botonRegistrarCobro }).element();
		expect(cuentas.contains(cobrado)).toBe(true);
		expect(cuentas.contains(envio)).toBe(true);
		expect(cuentas.contains(ganancia)).toBe(true);
		expect(vaAntes(cobrado, envio)).toBe(true);
		expect(vaAntes(envio, ganancia)).toBe(true);
		expect(vaAntes(ganancia, cobrar)).toBe(true);
		expect([...cuentas.querySelectorAll('.etiqueta')].map((nodo) => nodo.textContent)).toEqual([
			M.fichaDePedido.etiquetaCobrado,
			M.fichaDePedido.etiquetaEnvio,
			M.fichaDePedido.etiquetaGanancia
		]);
	});

	it('las acciones menos Borrar van en un bloque, con su ícono, y la flecha solo al abrir otra pantalla', async () => {
		const clienteId = await crearCliente(undefined, { nombre: 'María', telefono: '55 0000 0001' });
		ruta.params.id = await sembrarPedido({ clienteId });
		montar();

		const ver = page.getByRole('link', { name: M.pedidos.botonVerCliente });
		await enDocumento(ver);
		const acciones = document.querySelector('section[aria-labelledby="acciones-del-pedido"]')!;
		const filas = [...acciones.querySelectorAll('.bloque > a, .bloque > button')];
		expect(filas.map((nodo) => nodo.tagName)).toEqual(['A', 'A', 'A', 'BUTTON', 'BUTTON', 'A']);
		expect(filas.map((nodo) => nodo.textContent?.trim())).toEqual([
			M.pedidos.botonVerCliente,
			M.clientes.botonLlamar,
			M.clientes.botonMandarPorWhatsApp,
			M.pedidos.botonCompartir,
			M.pedidos.botonRepetir,
			M.pedidos.botonEditarDatos
		]);
		expect(
			filas.map((nodo) => nodo.querySelector('svg[data-gesto]')?.getAttribute('data-gesto'))
		).toEqual(['personas', 'telefono', 'whatsapp', 'compartir', 'mas', 'lapiz']);
		expect(
			filas
				.filter((nodo) => nodo.querySelector('svg[data-gesto="chevron-derecha"]'))
				.map((nodo) => nodo.textContent?.trim())
		).toEqual([M.pedidos.botonVerCliente, M.pedidos.botonEditarDatos]);
		const borrar = page.getByRole('button', { name: M.pedidos.eliminarEtiqueta }).element();
		expect(acciones.contains(borrar)).toBe(true);
		expect(borrar.closest('.bloque')).toBeNull();
		expect(acciones.querySelectorAll('.bloque .bloque')).toHaveLength(0);
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('la entrega dice atrasado, hoy o mañana igual que en las listas', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 23, 12));
		const casos = [
			['2026-12-22', 'atrasado', '22 de diciembre'],
			['2026-12-23', 'hoy', '23 de diciembre'],
			['2026-12-24', 'manana', '24 de diciembre']
		] as const;
		for (const [fecha, momento, dia] of casos) {
			ruta.params.id = await sembrarPedido({ fechaEntrega: fecha });
			montar();

			await enDocumento(page.getByText(M.pedidos.entregaCuando(momento, dia)));
			for (const vista of vistas.splice(0)) await vista.unmount();
		}
	});

	it('sin productos dice Falta elegir productos y ofrece Elegir productos como acción principal', async () => {
		ruta.params.id = await sembrarPedido({ sinLineas: true });
		montar();

		await enDocumento(page.getByRole('heading', { level: 2, name: M.pedidos.accionesTitulo }));
		await expect.element(page.getByText(M.pedidos.faltaElegirProductos)).toBeInTheDocument();
		const accion = page.getByRole('link', { name: M.pedidos.botonElegirProductos });
		await expect.element(accion).toHaveAttribute('href', `/pedidos/${ruta.params.id}/productos`);
		expect(accion.element().classList.contains('boton-principal')).toBe(true);
		const aviso = document.querySelector('p.aviso') as HTMLElement;
		expect(aviso?.textContent?.trim()).toBe(M.pedidos.faltaElegirProductos);
		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-aviso)';
		document.body.appendChild(sonda);
		expect(getComputedStyle(aviso).color).toBe(getComputedStyle(sonda).color);
		sonda.remove();
		expect(getComputedStyle(aviso).fontWeight).toBe('600');
		expect(document.querySelector('p.precio-destacado')).toBeNull();
		expect(document.body.textContent).not.toContain(M.pedidos.cobradoTodo);
		expect(document.body.textContent).not.toContain(M.pedidos.saldo('$0.00'));
		expect(document.body.textContent).toContain(M.pedidos.cobrado('$0.00'));
	});

	it('con adelanto mayor que el total dice cuánto sobra', async () => {
		ruta.params.id = await sembrarPedido({ adelantoCentavos: 7000 });
		montar();

		await enDocumento(page.getByRole('heading', { level: 2, name: M.pedidos.accionesTitulo }));
		await expect.element(page.getByText(M.pedidos.cobradoConSobra('$50.00'))).toBeInTheDocument();
	});

	it('entregado y cobrado no tiene botón principal y dice Cobrado.', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 23, 12));
		ruta.params.id = await sembrarPedido({ adelantoCentavos: 2000, entregado: true });
		montar();

		await enDocumento(page.getByRole('heading', { level: 2, name: M.pedidos.accionesTitulo }));
		expect(document.querySelectorAll('.boton-principal')).toHaveLength(0);
		await expect.element(page.getByText(M.pedidos.cobradoTodo)).toBeInTheDocument();
		const ver = page.getByRole('link', { name: M.pedidos.botonVerPagos });
		await expect.element(ver).toHaveAttribute('href', `/pedidos/${ruta.params.id}/cobros`);
	});

	it('con cliente ofrece Ver cliente primero en Más acciones, y sin cliente no lo ofrece', async () => {
		const clienteId = await crearCliente(undefined, { nombre: 'María', telefono: '' });
		ruta.params.id = await sembrarPedido({ clienteId });
		montar();

		const ver = page.getByRole('link', { name: M.pedidos.botonVerCliente });
		await expect.element(ver).toHaveAttribute('href', `/clientes/${clienteId}`);
		const acciones = document.querySelector('section[aria-labelledby="acciones-del-pedido"]')!;
		expect(acciones.querySelector('a, button')).toBe(ver.element());

		for (const vista of vistas.splice(0)) await vista.unmount();
		ruta.params.id = await sembrarPedido();
		montar();
		await enDocumento(page.getByRole('heading', { level: 2, name: M.pedidos.accionesTitulo }));
		expect(page.getByRole('link', { name: M.pedidos.botonVerCliente }).elements()).toEqual([]);
	});

	it('con el teléfono del cliente ofrece Llamar y Mandar por WhatsApp con el presupuesto', async () => {
		const clienteId = await crearCliente(undefined, { nombre: 'María', telefono: '55 0000 0001' });
		await guardarAjustes(db, {
			negocio: {
				nombre: 'Dulces Abril',
				comoPagar: 'Transferencia & efectivo',
				pais: null,
				otrosPaises: false
			}
		});
		ruta.params.id = await sembrarPedido({ clienteId, adelantoCentavos: 500 });
		montar();

		const ver = page.getByRole('link', { name: M.pedidos.botonVerCliente });
		const llamar = page.getByRole('link', { name: M.clientes.botonLlamar });
		const whatsapp = page.getByRole('link', { name: M.clientes.botonMandarPorWhatsApp });
		const compartir = page.getByRole('button', { name: M.pedidos.botonCompartir });
		await enDocumento(compartir);
		expect(vaAntes(ver.element(), llamar.element())).toBe(true);
		expect(vaAntes(llamar.element(), whatsapp.element())).toBe(true);
		expect(vaAntes(whatsapp.element(), compartir.element())).toBe(true);
		await expect.element(llamar).toHaveAttribute('href', 'tel:+525500000001');
		const href = whatsapp.element().getAttribute('href')!;
		expect(href.startsWith('https://wa.me/525500000001?text=')).toBe(true);
		const texto = decodeURIComponent(href.split('?text=')[1]);
		expect(texto.split('\n')[0]).toBe('Dulces Abril');
		expect(texto).toContain('Pedido de María');
		expect(texto).toContain('2 Galletas a $10.00: $20.00');
		expect(texto).toContain('Total: $20.00');
		expect(texto).toContain('Cómo pagar: Transferencia & efectivo');
		expect(texto.split('\n').at(-1)).toBe('Cómo pagar: Transferencia & efectivo');
	});

	it('sin productos el enlace de WhatsApp va sin texto y dice Escribir por WhatsApp', async () => {
		const clienteId = await crearCliente(undefined, { nombre: 'María', telefono: '55 0000 0001' });
		ruta.params.id = await sembrarPedido({ clienteId, sinLineas: true });
		montar();

		await expect
			.element(page.getByRole('link', { name: M.clientes.botonEscribirWhatsApp }))
			.toHaveAttribute('href', 'https://wa.me/525500000001');
		expect(page.getByRole('link', { name: M.clientes.botonMandarPorWhatsApp }).elements()).toEqual(
			[]
		);
	});

	it('deja el botón de borrar a 1,75rem de lo que tiene encima', async () => {
		ruta.params.id = await sembrarPedido();
		montar();
		await enDocumento(page.getByRole('heading', { level: 2, name: M.pedidos.accionesTitulo }));

		const eliminar = document.querySelector('.eliminar') as HTMLElement;
		const anterior = eliminar.previousElementSibling as HTMLElement;
		const distancia =
			eliminar.getBoundingClientRect().top - anterior.getBoundingClientRect().bottom;
		const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
		expect(distancia).toBeCloseTo(1.75 * rem, 0);
	});
});

describe('foco de la acción que sigue', () => {
	it('la pregunta de cobro recibe el foco, el atrás la cierra y devuelve el foco', async () => {
		ruta.params.id = await sembrarPedido({ adelantoCentavos: 500 });
		montar();
		const entregado = page.getByRole('button', { name: M.pedidos.botonEntregado });
		await expect.element(entregado).toBeInTheDocument();

		await entregado.click();
		const pregunta = page.getByText(M.pedidos.preguntaCobro('$15.00'));
		await expect.element(pregunta).toBeInTheDocument();
		expect(document.activeElement).toBe(pregunta.element());
		expect(document.querySelectorAll('.boton-principal')).toHaveLength(1);

		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(true);
		await expect.element(entregado).toBeInTheDocument();
		expect(document.activeElement).toBe(entregado.element());
	});
});

describe('repetir pedido', () => {
	async function crearPedidoConProducto(): Promise<string> {
		const ingrediente = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		const receta = await crearReceta(undefined, {
			nombre: 'Galletas',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, receta, ingrediente, 1000, 'g');
		const pedidoId = await crearPedido(undefined, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(undefined, pedidoId, {
			tipo: 'receta',
			refId: receta,
			cantidad: 2
		});
		return pedidoId;
	}

	it('crea un pedido nuevo, avisa y navega a su ficha', async () => {
		ruta.params.id = await crearPedidoConProducto();
		montar();
		const boton = page.getByRole('button', { name: 'Repetir pedido', exact: true });
		await expect.element(boton).toBeInTheDocument();

		await boton.click();

		await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledTimes(1));
		const destino = String(vi.mocked(goto).mock.calls[0][0]);
		expect(destino).toMatch(/^\/pedidos\/.+/);
		const nuevoId = destino.split('/').pop()!;
		expect(nuevoId).not.toBe(ruta.params.id);
		expect(await obtenerPedido(undefined, nuevoId)).toMatchObject({
			estado: 'pendiente',
			fechaEntrega: '',
			pagos: []
		});
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: 'Pedido repetido, sin fecha de entrega.',
			tipo: 'exito'
		});
	});

	it('muestra el botón también en un pedido entregado', async () => {
		ruta.params.id = await crearPedidoConProducto();
		await marcarEntregado(undefined, ruta.params.id);
		montar();

		await enDocumento(page.getByRole('button', { name: 'Repetir pedido', exact: true }));
	});
});
