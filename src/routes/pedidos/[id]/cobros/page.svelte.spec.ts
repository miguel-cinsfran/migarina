import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	crearCliente,
	crearPedido,
	marcarEntregado,
	obtenerPedido,
	registrarPago
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { DURACION_FESTEJO_MS, estaFestejando } from '$lib/miga/festejo.svelte';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const tituloInicial = document.title;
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

async function sembrar(
	adelantoCentavos = 0,
	entregado = false,
	creadoEn?: number
): Promise<string> {
	const id = await crearPedido(undefined, {
		clienteId: null,
		fechaEntrega: '',
		adelantoCentavos,
		notas: '',
		...(creadoEn === undefined ? {} : { creadoEn })
	});
	await db.lineasDePedido.add({
		id: `linea-${id}`,
		pedidoId: id,
		tipo: 'receta',
		refId: 'galletas',
		nombre: 'Galletas',
		cantidad: 2,
		precioUnitarioCentavos: 10000,
		costoUnitarioCc: null,
		creadoEn: 1
	});
	if (entregado) await marcarEntregado(undefined, id, new Date(2026, 11, 20, 12).getTime());
	return id;
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	vi.useRealTimers();
	if (estaFestejando()) {
		await new Promise((resolver) => setTimeout(resolver, DURACION_FESTEJO_MS));
	}
	await db.pedidos.clear();
	await db.clientes.clear();
	await db.lineasDePedido.clear();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	AJUSTES.miga.sonidos.guardar(true);
	vi.restoreAllMocks();
	vi.mocked(goto).mockClear();
	document.title = tituloInicial;
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

function pulsar(elemento: Element) {
	(elemento as HTMLElement).click();
}

describe('pantalla de cobros del pedido', () => {
	it('muestra Volver, título, saldo, formulario con el saldo y hoy, y Pagos vacío', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 24, 12));
		const clienteId = await crearCliente(undefined, { nombre: 'María', telefono: '' });
		const id = await sembrar();
		await db.pedidos.update(id, { clienteId });
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Cobros del pedido de María' }))
			.toBeInTheDocument();
		const volver = page.getByRole('button', { name: M.comun.volverA(M.pedidos.tituloDe('María')) });
		await expect.element(volver).toBeInTheDocument();
		await expect.element(page.getByText('Falta cobrar: $200.00.')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Monto')).toHaveValue('200');
		await expect.element(page.getByLabelText('Fecha del pago')).toHaveValue('2026-12-24');
		await expect
			.element(page.getByRole('heading', { level: 2, name: 'Pagos' }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Todavía no hay pagos.')).toBeInTheDocument();
		expect(
			(await axe.run(document.body, { rules: { region: { enabled: false } } })).violations
		).toEqual([]);
	});

	it('suma el envío al saldo y al cobro final de la pantalla de cobros', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 24, 12));
		ruta.params.id = await sembrar(15000);
		await db.pedidos.update(ruta.params.id, { envioCentavos: 4000 });
		montar();

		await expect.element(page.getByText('Falta cobrar: $90.00.')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Monto')).toHaveValue('90');
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).element());
		await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledTimes(1));
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: 'Se cobraron $90.00. Pedido cobrado.',
			tipo: 'exito'
		});
	});

	it('registra un pago menor que el saldo, avisa y vuelve a la ficha', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 24, 12));
		ruta.params.id = await sembrar(6000);
		montar();

		await page.getByLabelText('Monto').fill('50');
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).element());
		await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledTimes(1));
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: 'Se cobraron $50.00. Falta cobrar: $90.00.',
			tipo: 'exito'
		});
		expect((await obtenerPedido(undefined, ruta.params.id))?.pagos).toMatchObject([
			{ montoCentavos: 6000 },
			{ montoCentavos: 5000, fecha: new Date(2026, 11, 24).getTime() }
		]);
	});

	it('cierra el pedido entregado con el último pago, avisa, festeja y vuelve', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 24, 12));
		ruta.params.id = await sembrar(6000, true);
		await registrarPago(undefined, ruta.params.id, {
			montoCentavos: 5000,
			fecha: new Date(2026, 11, 24).getTime()
		});
		montar();

		await expect.element(page.getByText('Falta cobrar: $90.00.')).toBeInTheDocument();
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).element());
		await esperar(() => expect(estaFestejando()).toBe(true));
		expect(obtenerAvisoVisible()).toMatchObject({
			mensaje: 'Se cobraron $90.00. Pedido cobrado.',
			tipo: 'exito'
		});
		expect(vi.mocked(goto)).toHaveBeenCalledTimes(1);
	});

	it('registrar el último pago reproduce cobro cuando no hay festejo con sonido', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 24, 12));
		AJUSTES.miga.sonidos.guardar(false);
		ruta.params.id = await sembrar(6000, true);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		await expect.element(page.getByText('Falta cobrar: $140.00.')).toBeInTheDocument();
		await page.getByLabelText('Monto').fill('140');
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).element());
		await esperar(() => expect(reproducir).toHaveBeenCalledWith('cobro'));
		expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain('miga-festejo');
	});

	it('registrar el último pago no reproduce cobro cuando hay festejo con sonido', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 24, 12));
		ruta.params.id = await sembrar(6000, true);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		await expect.element(page.getByText('Falta cobrar: $140.00.')).toBeInTheDocument();
		await page.getByLabelText('Monto').fill('140');
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).element());
		await esperar(() => expect(reproducir).toHaveBeenCalledWith('miga-festejo'));
		expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain('cobro');
	});

	it('lista los pagos y corrige o quita uno sin salir de la pantalla', async () => {
		vi.useFakeTimers({ toFake: ['Date'] });
		vi.setSystemTime(new Date(2026, 11, 24, 12));
		ruta.params.id = await sembrar(6000, false, new Date(2026, 11, 24).getTime());
		await registrarPago(undefined, ruta.params.id, {
			montoCentavos: 5000,
			fecha: new Date(2026, 11, 24).getTime()
		});
		montar();

		await expect
			.element(page.getByRole('button', { name: '$60.00, 24 de diciembre' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: '$50.00, 24 de diciembre' }))
			.toBeInTheDocument();
		const filas = [...document.querySelectorAll('ul.bloque button.fila')];
		expect(filas.map((nodo) => nodo.getAttribute('aria-label'))).toEqual([
			'$50.00, 24 de diciembre',
			'$60.00, 24 de diciembre'
		]);
		expect(
			filas.map((nodo) => ({
				texto: nodo.querySelector('.principal')?.textContent,
				importe: nodo.querySelector('.importe')?.textContent
			}))
		).toEqual([
			{ texto: '24 de diciembre', importe: '$50.00' },
			{ texto: '24 de diciembre', importe: '$60.00' }
		]);
		pulsar(page.getByRole('button', { name: '$60.00, 24 de diciembre' }).element());
		await expect.element(page.getByLabelText('Monto').last()).toBeInTheDocument();
		await page.getByLabelText('Monto').last().fill('80');
		pulsar(page.getByRole('button', { name: M.pedidos.botonGuardar }).last().element());
		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe('Pago guardado. Falta cobrar: $70.00.')
		);
		await expect.element(page.getByLabelText('Monto')).toHaveValue('70');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();

		const reproducir = vi.spyOn(sonido, 'reproducir');
		pulsar(page.getByRole('button', { name: '$80.00, 24 de diciembre' }).element());
		const quitar = page.getByRole('button', {
			name: 'Quitar el pago de $80.00 del 24 de diciembre'
		});
		await expect.element(quitar).toBeInTheDocument();
		pulsar(quitar.element());
		await expect
			.element(page.getByText('¿Quitar el pago de $80.00 del 24 de diciembre?'))
			.toBeInTheDocument();
		expect(obtenerAvisoVisible()?.mensaje).toBe('Pago guardado. Falta cobrar: $70.00.');
		pulsar(page.getByRole('button', { name: M.comun.botonSiEliminar }).element());
		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe('Pago quitado. Falta cobrar: $150.00.')
		);
		await expect.element(page.getByLabelText('Monto')).toHaveValue('150');
		expect(reproducir).toHaveBeenCalledWith('quitado');
		expect(reproducir).not.toHaveBeenCalledWith('eliminado');
		expect(vi.mocked(goto)).not.toHaveBeenCalled();
	});

	it('al quitar el último pago el foco va al título', async () => {
		ruta.params.id = await sembrar(6000, false, new Date(2026, 11, 24).getTime());
		await registrarPago(undefined, ruta.params.id, {
			montoCentavos: 5000,
			fecha: new Date(2026, 11, 24).getTime()
		});
		montar();

		await expect.element(page.getByRole('heading', { level: 1 })).toBeInTheDocument();
		pulsar(page.getByRole('button', { name: '$50.00, 24 de diciembre' }).element());
		const quitarCincuenta = page.getByRole('button', {
			name: 'Quitar el pago de $50.00 del 24 de diciembre'
		});
		await expect.element(quitarCincuenta).toBeInTheDocument();
		pulsar(quitarCincuenta.element());
		await expect
			.element(page.getByText('¿Quitar el pago de $50.00 del 24 de diciembre?'))
			.toBeInTheDocument();
		pulsar(page.getByRole('button', { name: M.comun.botonSiEliminar }).element());
		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe('Pago quitado. Falta cobrar: $140.00.')
		);
		expect(document.activeElement?.tagName).toBe('BUTTON');
		const sesenta = page.getByRole('button', { name: '$60.00, 24 de diciembre' });
		await expect.element(sesenta).toBeInTheDocument();
		pulsar(sesenta.element());
		const quitarSesenta = page.getByRole('button', {
			name: 'Quitar el pago de $60.00 del 24 de diciembre'
		});
		await expect.element(quitarSesenta).toBeInTheDocument();
		pulsar(quitarSesenta.element());
		await expect
			.element(page.getByText('¿Quitar el pago de $60.00 del 24 de diciembre?'))
			.toBeInTheDocument();
		pulsar(page.getByRole('button', { name: M.comun.botonSiEliminar }).element());
		await expect.element(page.getByText('Todavía no hay pagos.')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.querySelector('h1'));
	});

	it('mientras carga el título es el genérico y no el de no encontrado', async () => {
		ruta.params.id = await sembrar();
		document.title = 'Otra pantalla';
		demora.activa = true;
		montar();

		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		expect(document.title).toBe(M.pedidos.detalleTituloDefecto);
		demora.resolver?.();
		demora.activa = false;
		await esperar(() => expect(document.title).toBe(M.pedidos.tituloCobrosDe(null)));
	});

	it('dice cuánto sobra cuando el cobro pasa el total', async () => {
		ruta.params.id = await sembrar(25000);
		montar();

		await expect.element(page.getByText(M.pedidos.cobradoConSobra('$50.00'))).toBeInTheDocument();
		expect(page.getByText(M.pedidos.cobradoTodo, { exact: true }).elements()).toEqual([]);
	});

	it('sin productos dice Falta elegir productos en vez de Cobrado', async () => {
		ruta.params.id = await crearPedido(undefined, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 1000,
			notas: ''
		});
		montar();

		await expect.element(page.getByText(M.pedidos.faltaElegirProductos)).toBeInTheDocument();
		expect(page.getByText(M.pedidos.cobradoTodo, { exact: true }).elements()).toEqual([]);
	});
});
