import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import type { ResumenDeReceta } from '$lib/datos/consultas';
import type { Moneda, Receta } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import EdicionDeReceta from './EdicionDeReceta.svelte';

const escenario = vi.hoisted(() => ({
	receta: undefined as Receta | undefined,
	resumen: undefined as ResumenDeReceta | undefined,
	moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 } as Moneda
}));

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));
vi.mock('$app/paths', () => ({ resolve: (ruta: string) => ruta }));
vi.mock('$lib/datos/consultas', () => ({
	obtenerReceta: async () => escenario.receta,
	obtenerAjustes: async () => ({ moneda: escenario.moneda }),
	costoDeReceta: async () => escenario.resumen
}));

const vistas: ReturnType<typeof render>[] = [];

function resumen(parcial: Partial<ResumenDeReceta> = {}): ResumenDeReceta {
	return {
		ingredientesCc: 0,
		gastosCc: 0,
		trabajoCc: 0,
		totalCc: 0,
		decoracionesCc: 0,
		porPiezaCc: 0,
		costoPiezaConocidoCc: 0,
		precioPiezaCentavos: null,
		gananciaPiezaCc: null,
		precioDocenaCentavos: null,
		faltaTrabajoEnAjustes: false,
		faltantes: [],
		...parcial
	};
}

async function montarYLeer(): Promise<string> {
	const vista = render(EdicionDeReceta, {
		recetaId: 'pastel',
		titulo: (nombre: string) => `Costos de ${nombre}`,
		children: (() => '') as never
	});
	vistas.push(vista);
	await esperar(() => expect(document.querySelector('h1')).toBeInTheDocument());
	return vista.component.precioParaAnuncio();
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
});

describe('precioParaAnuncio', () => {
	it('anuncia el precio cuando hay precio', async () => {
		escenario.receta = {
			id: 'pastel',
			nombre: 'Pastel',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		};
		escenario.resumen = resumen({ precioPiezaCentavos: 3550 });

		expect(await montarYLeer()).toBe(M.recetas.anuncioPrecioPieza('$35.50'));
	});

	it('dice que faltan las piezas solo cuando piezas no es mayor que cero', async () => {
		escenario.receta = {
			id: 'pastel',
			nombre: 'Pastel',
			piezas: 0,
			recargoPorciento: null,
			preparacion: ''
		};
		escenario.resumen = resumen();

		expect(await montarYLeer()).toBe('Faltan las piezas por tanda.');
	});

	it('dice costo incompleto cuando faltan ingredientes y no hay precio', async () => {
		escenario.receta = {
			id: 'pastel',
			nombre: 'Pastel',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		};
		escenario.resumen = resumen({ faltantes: ['harina'], costoPiezaConocidoCc: null });

		expect(await montarYLeer()).toBe('Costo incompleto.');
	});

	it('dice que falta agregar ingredientes cuando no hay líneas ni precio', async () => {
		escenario.receta = {
			id: 'pastel',
			nombre: 'Pastel',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		};
		escenario.resumen = resumen({ costoPiezaConocidoCc: null });

		expect(await montarYLeer()).toBe('Falta agregar ingredientes.');
	});
});
