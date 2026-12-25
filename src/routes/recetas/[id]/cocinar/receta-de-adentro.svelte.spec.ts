import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { enfocarLlegada, prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { guardarSesion } from '$lib/cocina/sesion';
import { limpiarTemporizador } from '$lib/cocina/temporizador.svelte';
import { agregarLinea, crearIngrediente, crearReceta } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { reiniciarRecorrido, registrarPaso } from '$lib/navegacion/recorrido';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' }, url: new URL('http://localhost/recetas/') }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

async function sembrar() {
	const azucar = await crearIngrediente(undefined, {
		nombre: 'Azúcar',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 1800
	});
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 5000
	});
	const betun = await crearReceta(undefined, {
		nombre: 'Betún',
		piezas: 1,
		recargoPorciento: null,
		preparacion: '',
		rinde: { cantidad: 1200, unidad: 'g' },
		soloDentro: true
	});
	await agregarLinea(undefined, betun, azucar, 1000, 'g');
	const pastel = await crearReceta(undefined, {
		nombre: 'Pastel',
		piezas: 12,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, pastel, harina, 500, 'g');
	await agregarLinea(undefined, pastel, betun, 300, 'g', undefined, undefined, true);
	return { azucar, harina, betun, pastel };
}

function montar(id: string, consulta = '') {
	ruta.params.id = id;
	ruta.url = new URL(`http://localhost/recetas/${id}/cocinar${consulta}`);
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

function pulsarEnlace(nombre: string) {
	const enlace = page.getByRole('link', { name: nombre }).element();
	enlace.addEventListener('click', (evento) => evento.preventDefault(), { once: true });
	(enlace as HTMLElement).click();
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	limpiarTemporizador();
	localStorage.removeItem('cocina');
	localStorage.removeItem('cocina-temporizador');
	await Promise.all([
		db.recetas.clear(),
		db.lineasDeReceta.clear(),
		db.ingredientes.clear(),
		db.cambiosDePrecio.clear()
	]);
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	reiniciarRecorrido();
	vi.mocked(goto).mockClear();
	ruta.params.id = '';
	prepararLlegada(null);
});

describe('recetas de adentro en Cocinar', () => {
	it('el renglón de adentro abre su Cocinar con las tandas que hacen falta', async () => {
		const { betun, pastel } = await sembrar();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar(pastel, '?tandas=2');

		const casilla = page.getByRole('checkbox', { name: '600 gramos de Betún' });
		await expect.element(casilla).toBeInTheDocument();
		const enlace = page.getByRole('link', { name: 'Preparar Betún' });
		await expect.element(enlace).toHaveAttribute('href', `/recetas/${betun}/cocinar?tandas=0.5`);
		expect(
			casilla.element().parentElement!.querySelector('label')!.getBoundingClientRect().height
		).toBeGreaterThanOrEqual(44);
		expect(enlace.element().getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
		expect(enlace.element().getBoundingClientRect().width).toBeGreaterThanOrEqual(44);

		pulsarEnlace('Preparar Betún');
		expect(reproducir).toHaveBeenCalledWith('abrir');
		reproducir.mockRestore();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('con una tanda del pastel abre 0.25 tandas y el betún dice un cuarto de tanda', async () => {
		const { betun, pastel } = await sembrar();
		const primera = montar(pastel, '?tandas=1');
		await expect
			.element(page.getByRole('link', { name: 'Preparar Betún' }))
			.toHaveAttribute('href', `/recetas/${betun}/cocinar?tandas=0.25`);
		await primera.unmount();
		vistas.pop();

		montar(betun, '?tandas=0.25');
		await expect
			.element(page.getByText('Para un cuarto de tanda. Salen 300 gramos.'))
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('piezas');
	});

	it('una cantidad que no es entera ni media se dice con número', async () => {
		const { betun } = await sembrar();
		montar(betun, '?tandas=0.27');
		await expect.element(page.getByText('Para 0.27 tandas. Salen 324 gramos.')).toBeInTheDocument();
	});

	it('una receta con rinde que también se vende dice lo que sale, no piezas', async () => {
		const betun = await crearReceta(undefined, {
			nombre: 'Betún de venta',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		montar(betun, '?tandas=0.25');
		await expect
			.element(page.getByText('Para un cuarto de tanda. Salen 300 gramos.'))
			.toBeInTheDocument();
		expect(document.body.textContent).not.toContain('piezas');
	});

	it('no hay enlace si la receta de adentro ya no existe o no rinde', async () => {
		const { betun, pastel } = await sembrar();
		await db.recetas.delete(betun);
		const primera = montar(pastel);
		await expect
			.element(page.getByRole('link', { name: 'Preparar Betún' }))
			.not.toBeInTheDocument();
		await primera.unmount();
		vistas.pop();

		await db.recetas.add({
			id: betun,
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 1
		});
		montar(pastel);
		await expect
			.element(page.getByRole('link', { name: 'Preparar Betún' }))
			.not.toBeInTheDocument();
	});

	it('volver desde el betún lleva al pastel con lo marcado y el foco en el enlace', async () => {
		const { betun, pastel } = await sembrar();
		const lineaHarina = (await db.lineasDeReceta.where('recetaId').equals(pastel).toArray()).find(
			(linea) => !linea.esReceta
		)!;
		guardarSesion(pastel, {
			tandas: 1,
			indice: 0,
			marcados: [lineaHarina.id],
			tocadoEn: Date.now()
		});

		const primera = montar(pastel, '?tandas=1');
		await expect
			.element(page.getByRole('checkbox', { name: '300 gramos de Betún' }))
			.not.toBeChecked();
		await expect
			.element(page.getByRole('checkbox', { name: '500 gramos de Harina' }))
			.toBeChecked();
		registrarPaso(
			`/recetas/${pastel}/cocinar`,
			`/recetas/${betun}/cocinar`,
			false,
			M.cocina.titulo('Pastel')
		);
		await primera.unmount();
		vistas.pop();

		montar(betun, '?tandas=0.25');
		await page.getByRole('button', { name: `Volver a ${M.cocina.titulo('Pastel')}` }).click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith(`/recetas/${pastel}/cocinar`);
		await vistas.pop()?.unmount();

		prepararLlegada(`/recetas/${betun}/cocinar`);
		montar(pastel, '?tandas=1');
		const enlace = page.getByRole('link', { name: 'Preparar Betún' });
		await expect.element(enlace).toBeInTheDocument();
		const principal = document.createElement('main');
		document.body.append(principal);
		principal.append(enlace.element().closest('.pantalla')!);
		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(enlace.element());
		await expect
			.element(page.getByRole('checkbox', { name: '500 gramos de Harina' }))
			.toBeChecked();
		principal.remove();
	});
});
