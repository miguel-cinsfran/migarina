import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { goto } from '$app/navigation';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { enfocarLlegada, prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	anotarPrecio,
	crearIngrediente,
	guardarPesoDeTaza,
	renombrarIngrediente
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const vistas: Awaited<ReturnType<typeof render>>[] = [];

function montar(enMain = false) {
	if (enMain) {
		const main = document.createElement('main');
		document.body.append(main);
		vistas.push(render(Pagina, { target: main }));
	} else vistas.push(render(Pagina));
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	limpiarAvisoVisible();
	prepararLlegada(null);
	resetearSupresionAnuncioDeRuta();
	await db.ingredientes.clear();
	await db.cambiosDePrecio.clear();
	vi.clearAllMocks();
	ruta.params.id = '';
});

describe('fila Una taza pesa de la ficha de ingrediente', () => {
	it('dice Sin anotar o los gramos guardados, lleva a la pantalla y solo sale en ingredientes por peso', async () => {
		const harina = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000
		});
		ruta.params.id = harina;
		montar();

		const fila = page.getByRole('button', {
			name: M.ajustes.nombreDeFila(M.medidas.filaTazaTitulo, M.medidas.sinPeso)
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().getAttribute('data-abre')).toBe(`/ingredientes/${harina}/taza`);
		await fila.click();
		expect(goto).toHaveBeenCalledWith(`/ingredientes/${harina}/taza`);
		for (const vista of vistas.splice(0)) await vista.unmount();

		await guardarPesoDeTaza(undefined, harina, 120);
		montar();
		await expect
			.element(
				page.getByRole('button', {
					name: M.ajustes.nombreDeFila(M.medidas.filaTazaTitulo, '120 gramos')
				})
			)
			.toBeInTheDocument();
		for (const vista of vistas.splice(0)) await vista.unmount();

		const aceite = await crearIngrediente(undefined, {
			nombre: 'Aceite',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		ruta.params.id = aceite;
		montar();
		expect(page.getByText(M.medidas.filaTazaTitulo).elements()).toEqual([]);
	});

	it('al volver de la pantalla de la taza enfoca la fila que se había abierto', async () => {
		const harina = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000,
			gramosPorTaza: 120
		});
		prepararLlegada(`/ingredientes/${harina}/taza`);
		ruta.params.id = harina;
		montar(true);

		const fila = page.getByRole('button', {
			name: M.ajustes.nombreDeFila(M.medidas.filaTazaTitulo, '120 gramos')
		});
		await expect.element(fila).toBeInTheDocument();
		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(fila.element());
	});

	it('cambiar el nombre o anotar un precio nuevo conserva el peso de la taza', async () => {
		const harina = await crearIngrediente(undefined, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000,
			gramosPorTaza: 120
		});
		await renombrarIngrediente(undefined, harina, 'Harina de trigo');
		expect((await db.ingredientes.get(harina))?.gramosPorTaza).toBe(120);

		await anotarPrecio(undefined, harina, 6500, 500);
		ruta.params.id = harina;
		montar();
		await expect
			.element(
				page.getByRole('button', {
					name: M.ajustes.nombreDeFila(M.medidas.filaTazaTitulo, '120 gramos')
				})
			)
			.toBeInTheDocument();
	});
});
