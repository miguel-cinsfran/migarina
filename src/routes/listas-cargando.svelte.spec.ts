import type { Component } from 'svelte';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { M } from '$lib/mensajes/ui';
import PaginaPedidos from './pedidos/+page.svelte';
import PaginaPendientes from './pedidos/pendientes/+page.svelte';
import PaginaPorCobrar from './pedidos/por-cobrar/+page.svelte';
import PaginaEntregados from './pedidos/entregados/+page.svelte';
import PaginaClientes from './clientes/+page.svelte';
import PaginaCliente from './clientes/[id]/+page.svelte';
import PaginaDecoraciones from './decoraciones/+page.svelte';
import PaginaIngredientes from './ingredientes/+page.svelte';
import PaginaIngrediente from './ingredientes/[id]/+page.svelte';
import PaginaMercancias from './mercancias/+page.svelte';
import PaginaRecetas from './recetas/+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));

const vivo = vi.hoisted(() => ({ clave: '', valor: undefined as unknown }));
vi.mock('$lib/datos/vivo.svelte', () => {
	const moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
	const resumen = {
		pedidos: 0,
		cobradoCentavos: 0,
		costoCc: 0,
		gananciaCc: 0,
		desde: 0,
		hasta: 0
	};
	const listos: Record<string, unknown> = {
		ajustes: {
			id: 1,
			moneda,
			recargoPorciento: 0,
			sonidos: false,
			recordatorios: { entregas: false, cobros: false, respaldo: false }
		},
		'resumen-ventas': { semana: resumen, mes: resumen },
		clientes: [{ id: 'cliente-1', nombre: 'Alba', telefono: '', creadoEn: 0 }],
		ingredientes: [
			{
				id: 'ingrediente-1',
				nombre: 'Harina',
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 1000,
				creadoEn: 0
			}
		]
	};
	return {
		enVivo: (clave: string) => ({
			get valor() {
				return clave === vivo.clave ? vivo.valor : listos[clave];
			},
			error: null
		})
	};
});

type Fila = {
	nombre: string;
	Pagina: Component;
	rutaId?: string;
	clave: string;
	cargando: string;
	vacio: string;
};

const filas: Fila[] = [
	{
		nombre: 'pedidos',
		Pagina: PaginaPedidos,
		clave: 'pedidos',
		cargando: M.pedidos.cargando,
		vacio: M.pedidos.valorPendientes(0, 0)
	},
	{
		nombre: 'pendientes',
		Pagina: PaginaPendientes,
		clave: 'pedidos',
		cargando: M.pedidos.cargando,
		vacio: M.pedidos.sinPendientes
	},
	{
		nombre: 'por cobrar',
		Pagina: PaginaPorCobrar,
		clave: 'pedidos',
		cargando: M.pedidos.cargando,
		vacio: M.pedidos.sinPorCobrar
	},
	{
		nombre: 'entregados',
		Pagina: PaginaEntregados,
		clave: 'pedidos',
		cargando: M.pedidos.cargando,
		vacio: M.pedidos.sinEntregados
	},
	{
		nombre: 'clientes',
		Pagina: PaginaClientes,
		clave: 'clientes',
		cargando: M.clientes.cargando,
		vacio: M.clientes.listaVacia
	},
	{
		nombre: 'ficha de cliente',
		Pagina: PaginaCliente,
		rutaId: 'cliente-1',
		clave: 'pedidos-de-cliente-cliente-1',
		cargando: M.pedidos.cargando,
		vacio: M.clientes.sinPedidos
	},
	{
		nombre: 'decoraciones',
		Pagina: PaginaDecoraciones,
		clave: 'decoraciones',
		cargando: M.decoraciones.cargando,
		vacio: M.decoraciones.listaVacia
	},
	{
		nombre: 'ingredientes',
		Pagina: PaginaIngredientes,
		clave: 'ingredientes',
		cargando: M.ingredientes.cargando,
		vacio: M.ingredientes.listaVacia
	},
	{
		nombre: 'historial de ingrediente',
		Pagina: PaginaIngrediente,
		rutaId: 'ingrediente-1',
		clave: 'historial-ingrediente-1',
		cargando: M.ingredientes.historialCargando,
		vacio: M.ingredientes.historialVacio
	},
	{
		nombre: 'mercancías',
		Pagina: PaginaMercancias,
		clave: 'mercancias',
		cargando: M.mercancias.cargando,
		vacio: M.mercancias.listaVacia
	},
	{
		nombre: 'recetas',
		Pagina: PaginaRecetas,
		clave: 'recetas',
		cargando: M.recetas.cargando,
		vacio: M.recetas.listaVacia
	}
];

const vistas: ReturnType<typeof render>[] = [];

function montar(Pagina: Component) {
	vistas.push(render(Pagina));
}

describe.each(filas)('lista de $nombre', ({ Pagina, rutaId, clave, cargando, vacio }) => {
	beforeEach(() => {
		ruta.params.id = rutaId ?? '';
	});

	afterEach(async () => {
		for (const vista of vistas.splice(0)) await vista.unmount();
		vivo.clave = '';
		vivo.valor = undefined;
		ruta.params.id = '';
		resetearSupresionAnuncioDeRuta();
	});

	it('muestra cargando y no el texto de vacío antes de leer la lista', async () => {
		vivo.clave = clave;
		vivo.valor = undefined;
		montar(Pagina);

		await expect.element(page.getByText(cargando, { exact: true })).toBeInTheDocument();
		expect(page.getByText(vacio, { exact: true }).elements()).toEqual([]);
	});

	it('muestra el texto de vacío y no cargando cuando la lista leída está vacía', async () => {
		vivo.clave = clave;
		vivo.valor = [];
		montar(Pagina);

		await expect.element(page.getByText(vacio, { exact: true })).toBeInTheDocument();
		expect(page.getByText(cargando, { exact: true }).elements()).toEqual([]);
	});
});
