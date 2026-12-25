import 'fake-indexeddb/auto';
import { page, userEvent } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { goto } from '$app/navigation';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	crearCliente,
	crearDecoracion,
	crearIngrediente,
	crearMercancia,
	crearPedido,
	crearReceta
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { reiniciarRecorrido, registrarPaso } from '$lib/navegacion/recorrido';
import { consumirMarcaVolver } from '$lib/navegacion/transicion';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { reproductorDeAudio } from '$lib/sonido/reproductor';
import { sonido } from '$lib/sonido/sonido';
import NuevoCliente from './clientes/nuevo/+page.svelte';
import EditarCliente from './clientes/[id]/editar/+page.svelte';
import FichaCliente from './clientes/[id]/+page.svelte';
import NuevaDecoracion from './decoraciones/nueva/+page.svelte';
import EditarDecoracion from './decoraciones/[id]/editar/+page.svelte';
import FichaDecoracion from './decoraciones/[id]/+page.svelte';
import EditarIngrediente from './ingredientes/[id]/editar/+page.svelte';
import FichaIngrediente from './ingredientes/[id]/+page.svelte';
import EditarMercancia from './mercancias/[id]/editar/+page.svelte';
import FichaMercancia from './mercancias/[id]/+page.svelte';
import EditarPedido from './pedidos/[id]/editar/+page.svelte';
import FichaPedido from './pedidos/[id]/+page.svelte';
import EditarReceta from './recetas/[id]/editar/+page.svelte';
import FichaReceta from './recetas/[id]/+page.svelte';

const ruta = vi.hoisted(() => ({
	params: { id: '' },
	url: { searchParams: new URLSearchParams() }
}));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const reproducir = vi.fn(async () => undefined);
const vistas: ReturnType<typeof render>[] = [];

function montar(componente: Parameters<typeof render>[0]) {
	const vista = render(componente);
	vistas.push(vista);
	return vista;
}

async function crearDatos() {
	const cliente = await crearCliente(undefined, { nombre: 'María', telefono: '0981123456' });
	const ingrediente = await crearIngrediente(undefined, {
		nombre: 'Óregano',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000
	});
	const mercancia = await crearMercancia(undefined, 'Plato', 50);
	const decoracion = await crearDecoracion(undefined, { nombre: 'Crema', precioCentavos: 2500 });
	const receta = await crearReceta(undefined, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: 50,
		preparacion: 'Hornear'
	});
	const pedido = await crearPedido(undefined, {
		clienteId: cliente,
		fechaEntrega: '',
		adelantoCentavos: 0,
		notas: ''
	});
	return { cliente, ingrediente, mercancia, decoracion, receta, pedido };
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.delete();
	await db.open();
	reproducir.mockClear();
	vi.restoreAllMocks();
	vi.clearAllMocks();
	prepararLlegada(null);
	reiniciarRecorrido();
	resetearSupresionAnuncioDeRuta();
	resetearAvisoVisible();
	ruta.params.id = '';
});

describe('guardar una edición vuelve a la ficha y avisa', () => {
	const casos = [
		{
			clave: 'cliente',
			prefijo: 'clientes',
			Componente: EditarCliente,
			boton: M.comun.botonGuardarCambios,
			aviso: M.clientes.guardado
		},
		{
			clave: 'ingrediente',
			prefijo: 'ingredientes',
			Componente: EditarIngrediente,
			boton: M.ingredientes.formNombreBoton,
			aviso: M.ingredientes.nombreGuardado
		},
		{
			clave: 'mercancia',
			prefijo: 'mercancias',
			Componente: EditarMercancia,
			boton: M.comun.botonGuardarCambios,
			aviso: M.mercancias.mercanciaGuardada
		},
		{
			clave: 'decoracion',
			prefijo: 'decoraciones',
			Componente: EditarDecoracion,
			boton: M.comun.botonGuardarCambios,
			aviso: M.ajustes.cambiosGuardados
		},
		{
			clave: 'receta',
			prefijo: 'recetas',
			Componente: EditarReceta,
			boton: M.comun.botonGuardarCambios,
			aviso: /^Receta guardada\. /
		},
		{
			clave: 'pedido',
			prefijo: 'pedidos',
			Componente: EditarPedido,
			boton: M.comun.botonGuardarCambios,
			aviso: M.pedidos.pedidoGuardado
		}
	] as const;

	for (const caso of casos) {
		it(`al guardar ${caso.clave} vuelve a su ficha y avisa`, async () => {
			vi.spyOn(reproductorDeAudio, 'cargar').mockReturnValue({ reproducir });
			sonido.habilitar(true);
			const datos = await crearDatos();
			ruta.params.id = datos[caso.clave];
			montar(caso.Componente);

			const boton = page.getByRole('button', { name: caso.boton, exact: true });
			await expect.element(boton).toBeInTheDocument();
			await boton.click();

			await esperar(() =>
				expect(vi.mocked(goto)).toHaveBeenCalledExactlyOnceWith(
					`/${caso.prefijo}/${datos[caso.clave]}`
				)
			);
			if (typeof caso.aviso === 'string') {
				await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(caso.aviso));
			} else {
				await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toMatch(caso.aviso));
			}
			expect(consumirMarcaVolver()).toBe(true);
		});
	}
});

describe('borrar desde una ficha vuelve a la pantalla anterior', () => {
	const casos = [
		{
			clave: 'cliente',
			prefijo: 'clientes',
			Componente: FichaCliente,
			etiqueta: M.clientes.eliminarEtiqueta
		},
		{
			clave: 'ingrediente',
			prefijo: 'ingredientes',
			Componente: FichaIngrediente,
			etiqueta: M.ingredientes.eliminarEtiqueta
		},
		{
			clave: 'mercancia',
			prefijo: 'mercancias',
			Componente: FichaMercancia,
			etiqueta: M.mercancias.eliminarEtiqueta
		},
		{
			clave: 'decoracion',
			prefijo: 'decoraciones',
			Componente: FichaDecoracion,
			etiqueta: M.decoraciones.eliminarEtiqueta
		},
		{
			clave: 'receta',
			prefijo: 'recetas',
			Componente: FichaReceta,
			etiqueta: M.recetas.eliminarEtiqueta
		},
		{
			clave: 'pedido',
			prefijo: 'pedidos',
			Componente: FichaPedido,
			etiqueta: M.pedidos.eliminarEtiqueta
		}
	] as const;

	for (const caso of casos) {
		it(`al borrar ${caso.clave} vuelve a Inicio y no al destino fijo`, async () => {
			vi.spyOn(reproductorDeAudio, 'cargar').mockReturnValue({ reproducir });
			sonido.habilitar(true);
			const datos = await crearDatos();
			const id =
				caso.clave === 'cliente'
					? await crearCliente(undefined, { nombre: 'Alba', telefono: '0981123456' })
					: datos[caso.clave];
			const ficha = `/${caso.prefijo}/${id}`;
			registrarPaso('/', ficha, false, 'Inicio');
			ruta.params.id = id;
			montar(caso.Componente);

			await expect
				.element(page.getByRole('button', { name: caso.etiqueta, exact: true }))
				.toBeInTheDocument();
			await page.getByRole('button', { name: caso.etiqueta, exact: true }).click();
			await page.getByRole('button', { name: M.comun.botonSiEliminar, exact: true }).click();

			await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledExactlyOnceWith('/'));
			expect(consumirMarcaVolver()).toBe(true);
		});
	}
});

describe('crear un cliente o una decoración vuelve y avisa', () => {
	it('al crear un cliente vuelve y oye que se agregó', async () => {
		vi.spyOn(reproductorDeAudio, 'cargar').mockReturnValue({ reproducir });
		sonido.habilitar(true);
		registrarPaso('/', '/clientes/nuevo', false, 'Inicio');
		montar(NuevoCliente);

		await userEvent.type(page.getByRole('textbox', { name: M.comun.etiquetaNombre }), 'Alba');
		await userEvent.type(
			page.getByRole('textbox', { name: M.clientes.etiquetaTelefono }),
			'0981123456'
		);
		await page.getByRole('button', { name: M.clientes.botonGuardar, exact: true }).click();

		await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledExactlyOnceWith('/'));
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.comun.agregado('Alba'));
	});

	it('al crear una decoración vuelve y oye que se agregó', async () => {
		vi.spyOn(reproductorDeAudio, 'cargar').mockReturnValue({ reproducir });
		sonido.habilitar(true);
		registrarPaso('/', '/decoraciones/nueva', false, 'Inicio');
		montar(NuevaDecoracion);

		const nombre = page.getByRole('textbox', { name: M.comun.etiquetaNombre });
		await expect.element(nombre).toBeInTheDocument();
		await userEvent.type(nombre, 'Crema');
		await userEvent.type(
			page.getByRole('textbox', { name: M.decoraciones.etiquetaPrecio }),
			'25.00'
		);
		await page.getByRole('button', { name: M.decoraciones.botonGuardar, exact: true }).click();

		await esperar(() => expect(vi.mocked(goto)).toHaveBeenCalledExactlyOnceWith('/'));
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.comun.agregado('Crema'));
	});
});
