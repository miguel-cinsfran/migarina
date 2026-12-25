import '../../../../app.css';
import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { goto } from '$app/navigation';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import AvisoVisible from '$lib/componentes/AvisoVisible.svelte';
import {
	agregarLinea,
	crearIngrediente,
	crearReceta,
	guardarPesoDeTaza
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { reiniciarVolver } from '$lib/navegacion/atras-pantalla';
import { consumirMarcaVolver } from '$lib/navegacion/transicion';
import { esperar } from '$lib/pruebas/esperar';
import Pagina from './+page.svelte';

const ruta = vi.hoisted(() => ({ params: { id: '' } }));
vi.mock('$app/state', () => ({ page: ruta }));
vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const dobles = vi.hoisted(() => ({
	anunciarConFocoQuieto: vi.fn(),
	anunciarAssertive: vi.fn()
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarConFocoQuieto: dobles.anunciarConFocoQuieto,
	anunciarAssertive: dobles.anunciarAssertive,
	hayAvisoEnEspera: () => false
}));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: Awaited<ReturnType<typeof render>>[] = [];

function montar() {
	vistas.push(render(Pagina));
	vistas.push(render(AvisoVisible));
}

async function sembrarHarina(gramosPorTaza?: number): Promise<string> {
	return crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 5000,
		gramosPorTaza
	});
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	resetearAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	reiniciarVolver();
	consumirMarcaVolver();
	await db.open();
	await db.ingredientes.clear();
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	dobles.anunciarConFocoQuieto.mockClear();
	dobles.anunciarAssertive.mockClear();
	vi.clearAllMocks();
	ruta.params.id = '';
});

describe('peso de una taza de un ingrediente', () => {
	it('propone el peso conocido, guarda y avisa una sola vez al volver a la ficha', async () => {
		const id = await sembrarHarina();
		ruta.params.id = id;
		montar();

		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Una taza de Harina' }))
			.toBeInTheDocument();
		const campo = page.getByLabelText(M.medidas.etiquetaPesoDeTaza);
		expect(campo.element()).toHaveValue('120');
		expect(campo.element()).toHaveAttribute('inputmode', 'decimal');
		expect(campo.element()).not.toHaveAttribute('pattern');
		await expect.element(page.getByText(M.medidas.ayudaPesoPropuesto)).toBeInTheDocument();

		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await esperar(() => expect(goto).toHaveBeenCalledWith(`/ingredientes/${id}`));
		expect(consumirMarcaVolver()).toBe(true);
		expect((await db.ingredientes.get(id))?.gramosPorTaza).toBe(120);
		expect(obtenerAvisoVisible()?.mensaje).toBe('Cambios guardados.');
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledExactlyOnceWith('Cambios guardados.');
		expect(dobles.anunciarAssertive).not.toHaveBeenCalled();
	});

	it('corrige el peso y cuenta las recetas que cambiaron de costo', async () => {
		const id = await sembrarHarina(120);
		const enTazas = await crearReceta(undefined, {
			nombre: 'Galletas',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(undefined, enTazas, id, 1, 'taza');
		ruta.params.id = id;
		montar();

		await expect.element(page.getByLabelText(M.medidas.etiquetaPesoDeTaza)).toHaveValue('120');
		expect(page.getByText(M.medidas.ayudaPesoPropuesto).elements()).toEqual([]);
		await page.getByLabelText(M.medidas.etiquetaPesoDeTaza).fill('130');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		const aviso = 'Cambios guardados. Cambia el costo de 1 receta.';
		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(aviso));
		expect(dobles.anunciarConFocoQuieto).toHaveBeenCalledExactlyOnceWith(aviso);
		expect(await guardarPesoDeTaza(undefined, id, 130)).toBe(0);
		expect((await db.ingredientes.get(id))?.gramosPorTaza).toBe(130);
	});

	it('vacío y cero no guardan y dejan el foco en el campo con el error asociado', async () => {
		const id = await sembrarHarina(120);
		ruta.params.id = id;
		montar();

		await page.getByLabelText(M.medidas.etiquetaPesoDeTaza).fill('');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		await expect.element(page.getByText(M.comun.errorCantidadPositiva)).toBeInTheDocument();
		const campo = document.getElementById('peso-de-taza');
		expect(document.activeElement).toBe(campo);
		expect(campo).toHaveAttribute('aria-invalid', 'true');
		expect(campo).toHaveAttribute('aria-describedby', 'peso-de-taza-error');
		expect(obtenerAvisoVisible()).toBeNull();
		expect((await db.ingredientes.get(id))?.gramosPorTaza).toBe(120);

		await page.getByLabelText(M.medidas.etiquetaPesoDeTaza).fill('0');
		await page.getByRole('button', { name: M.comun.botonGuardarCambios }).click();

		expect(document.activeElement).toBe(campo);
		expect(obtenerAvisoVisible()).toBeNull();
		expect((await db.ingredientes.get(id))?.gramosPorTaza).toBe(120);
	});

	it('muestra no encontrado para un ingrediente que no existe o que no se compra por peso', async () => {
		ruta.params.id = 'inexistente';
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.ingredientes.noEncontradoTitulo }))
			.toBeInTheDocument();
		await expect.element(page.getByText(M.ingredientes.noEncontradoTexto)).toBeInTheDocument();
		for (const vista of vistas.splice(0)) await vista.unmount();

		const aceite = await crearIngrediente(undefined, {
			nombre: 'Aceite',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		ruta.params.id = aceite;
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.ingredientes.noEncontradoTitulo }))
			.toBeInTheDocument();
		await expect.element(page.getByText(M.ingredientes.noEncontradoTexto)).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
