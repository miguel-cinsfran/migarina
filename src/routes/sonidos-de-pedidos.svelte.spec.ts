import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { agregarLinea, crearIngrediente, crearPedido, crearReceta } from '$lib/datos/consultas';
import { db, type Pedido } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { DURACION_FESTEJO_MS, estaFestejando } from '$lib/miga/festejo.svelte';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import PaginaPedido from './pedidos/[id]/+page.svelte';
import PaginaProductos from './pedidos/[id]/productos/+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const compartir = vi.hoisted(() =>
	vi.fn(async (): Promise<'copiado' | 'compartido' | 'cancelado' | 'fallo'> => 'copiado')
);
vi.mock('$lib/interfaz/compartir', () => ({ compartirTexto: compartir }));

const vistas: ReturnType<typeof render>[] = [];

function montar(Pagina: Parameters<typeof render>[0]) {
	vistas.push(render(Pagina));
}

async function sembrarPedido(
	estado: Pedido['estado'],
	precioLineaCentavos: number
): Promise<string> {
	const id = await crearPedido(undefined, {
		clienteId: null,
		fechaEntrega: '',
		adelantoCentavos: 0,
		notas: ''
	});
	await db.lineasDePedido.add({
		id: `linea-${id}`,
		pedidoId: id,
		tipo: 'receta',
		refId: 'galletas',
		nombre: 'Galletas',
		cantidad: 1,
		precioUnitarioCentavos: precioLineaCentavos,
		costoUnitarioCc: 0,
		creadoEn: 1
	});
	if (estado === 'entregado') {
		await db.pedidos.update(id, { estado, entregadoEn: 1 });
	}
	ruta.params.id = id;
	return id;
}

beforeEach(() => {
	sonido.habilitar(true);
});

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	if (estaFestejando()) {
		await new Promise((resolver) => setTimeout(resolver, DURACION_FESTEJO_MS));
		expect(estaFestejando()).toBe(false);
	}
	await Promise.all([
		db.pedidos.clear(),
		db.clientes.clear(),
		db.lineasDePedido.clear(),
		db.recetas.clear(),
		db.lineasDeReceta.clear(),
		db.ingredientes.clear()
	]);
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	AJUSTES.miga.sonidos.guardar(true);
	compartir.mockReset();
	compartir.mockResolvedValue('copiado');
	vi.restoreAllMocks();
	ruta.params.id = '';
});

describe('sonidos de los productos del pedido', () => {
	it('agregar un producto reproduce agregado', async () => {
		const pedidoId = await sembrarPedido('pendiente', 1000);
		const ingredienteId = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		const recetaId = await crearReceta(undefined, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(undefined, recetaId, ingredienteId, 500, 'g');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaProductos);

		await page
			.getByRole('combobox', { name: M.pedidos.etiquetaProducto })
			.selectOptions(`receta:${recetaId}`);
		await page.getByLabelText(M.pedidos.etiquetaCantidad).fill('2');
		await page.getByRole('button', { name: M.pedidos.botonAgregar }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('agregado'));
		expect(await db.lineasDePedido.where('pedidoId').equals(pedidoId).count()).toBe(2);
	});

	it('cambiar un producto reproduce guardado', async () => {
		await sembrarPedido('pendiente', 1000);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaProductos);

		await page
			.getByRole('button', { name: M.pedidos.linea(1, 'Galletas', '$10.00', '$10.00') })
			.click();
		await page.getByRole('button', { name: M.pedidos.botonGuardar }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('guardado'));
	});
});

describe('sonidos de la ficha de pedido', () => {
	it('repetir reproduce duplicado', async () => {
		await sembrarPedido('pendiente', 1000);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaPedido);

		await page.getByRole('button', { name: M.pedidos.botonRepetir }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('duplicado'));
	});

	it('entregar reproduce entregado cuando no hay festejo con sonido', async () => {
		AJUSTES.miga.sonidos.guardar(false);
		await sembrarPedido('pendiente', 0);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaPedido);

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('entregado'));
	});

	it('entregar no reproduce entregado cuando hay festejo con sonido', async () => {
		await sembrarPedido('pendiente', 0);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaPedido);

		await page.getByRole('button', { name: M.pedidos.botonEntregado }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('miga-festejo'));
		expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain('entregado');
	});

	it('volver a pendiente reproduce guardado', async () => {
		AJUSTES.miga.sonidos.guardar(false);
		await sembrarPedido('entregado', 1000);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaPedido);

		await page.getByRole('button', { name: M.pedidos.botonPendiente }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('guardado'));
	});

	it.each(['copiado', 'compartido'] as const)(
		'compartir con resultado %s reproduce compartido',
		async (resultado) => {
			await sembrarPedido('pendiente', 1000);
			compartir.mockResolvedValue(resultado);
			const reproducir = vi.spyOn(sonido, 'reproducir');
			montar(PaginaPedido);

			await page.getByRole('button', { name: M.pedidos.botonCompartir }).click();

			await esperar(() => expect(reproducir).toHaveBeenCalledWith('compartido'));
		}
	);

	it('compartir con fallo reproduce error y no compartido', async () => {
		await sembrarPedido('pendiente', 1000);
		compartir.mockResolvedValue('fallo');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(PaginaPedido);

		await page.getByRole('button', { name: M.pedidos.botonCompartir }).click();

		await esperar(() => expect(reproducir).toHaveBeenCalledWith('error'));
		expect(reproducir.mock.calls.map(([evento]) => evento)).not.toContain('compartido');
	});
});
