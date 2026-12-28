import 'fake-indexeddb/auto';
import { tick } from 'svelte';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { leerSesion } from '$lib/cocina/sesion';
import { limpiarTemporizador, recuperar } from '$lib/cocina/temporizador.svelte';
import { agregarLinea, crearIngrediente, crearReceta } from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { textoDeIngrediente } from '$lib/dominio/recetario';
import { piezasEscaladas } from '$lib/dominio/tandas';
import { M } from '$lib/mensajes/ui';
import { guardarTexto } from '$lib/preferencias/guardadas';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const tituloInicial = document.title;
const ruta = vi.hoisted(() => ({
	params: { id: '' },
	url: new URL('http://localhost/recetas/')
}));
vi.mock('$app/state', () => ({ page: ruta }));
const ir = vi.hoisted(() => vi.fn(() => Promise.resolve()));
vi.mock('$app/navigation', () => ({ goto: ir }));

const demora = vi.hoisted(() => ({ activa: false, resolver: null as (() => void) | null }));
vi.mock('$lib/datos/consultas', async (importOriginal) => {
	const original = await importOriginal<typeof import('$lib/datos/consultas')>();
	return {
		...original,
		obtenerReceta: (base?: Parameters<typeof original.obtenerReceta>[0], recetaId?: string) => {
			if (!demora.activa) return original.obtenerReceta(base, recetaId!);
			return new Promise<Awaited<ReturnType<typeof original.obtenerReceta>>>((resolver) => {
				demora.resolver = () => void original.obtenerReceta(base, recetaId!).then(resolver);
			});
		}
	};
});

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];
let region: HTMLDivElement;
let urgente: HTMLDivElement;

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
	return vista;
}

function fijarUrl(id: string) {
	ruta.params.id = id;
	ruta.url = new URL(`http://localhost/recetas/${id}/cocinar`);
}

function fijarWakeLock(valor: unknown) {
	Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: valor });
}

async function guardarReceta(preparacion = '', nombre = 'Galletas'): Promise<string> {
	return crearReceta(undefined, {
		nombre,
		piezas: 12,
		recargoPorciento: null,
		preparacion
	});
}

async function guardarIngrediente(nombre: string): Promise<string> {
	return crearIngrediente(undefined, {
		nombre,
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000
	});
}

beforeEach(() => {
	region = document.createElement('div');
	region.id = 'live-polite';
	document.body.appendChild(region);
	urgente = document.createElement('div');
	urgente.id = 'live-assertive';
	document.body.appendChild(urgente);
});

function llamadasTemporizador(reproducir: Mock): number {
	return reproducir.mock.calls.filter(([evento]) => evento === 'temporizador').length;
}

function parrafoCon(texto: string): HTMLParagraphElement | undefined {
	return [...document.querySelectorAll('p')].find((elemento) => elemento.textContent === texto);
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	limpiarTemporizador();
	localStorage.removeItem('cocina');
	localStorage.removeItem('cocina-temporizador');
	if (vi.isFakeTimers()) {
		vi.clearAllTimers();
		vi.useRealTimers();
	}
	await db.recetas.clear();
	await db.lineasDeReceta.clear();
	await db.ingredientes.clear();
	region.remove();
	urgente.remove();
	delete (document as unknown as { visibilityState?: string }).visibilityState;
	delete (navigator as unknown as { wakeLock?: unknown }).wakeLock;
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
	ir.mockClear();
	document.title = tituloInicial;
	demora.activa = false;
	demora.resolver = null;
	ruta.params.id = '';
});

describe('modo cocinar', () => {
	it('muestra el título genérico mientras carga y el de la receta al terminar', async () => {
		const id = await guardarReceta('', 'Galletas de cocina');
		demora.activa = true;
		fijarUrl(id);
		document.title = 'Otra pantalla';
		montar();

		await esperar(() => expect(demora.resolver).toBeTypeOf('function'));
		expect(document.title).toBe(M.cocina.tituloDefecto);
		expect(
			page.getByRole('heading', { level: 1, name: M.cocina.tituloDefecto }).elements()
		).toHaveLength(1);

		demora.resolver?.();
		demora.activa = false;
		const titulo = page.getByRole('heading', {
			level: 1,
			name: M.cocina.titulo('Galletas de cocina')
		});
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		expect(document.title).toBe(M.cocina.titulo('Galletas de cocina'));
	});

	it('muestra no encontrada si el id no existe', async () => {
		fijarUrl('inexistente');
		document.title = 'Otra pantalla';
		montar();

		const titulo = page.getByRole('heading', { level: 1, name: M.recetas.noEncontradaTitulo });
		await expect.element(titulo).toBeInTheDocument();
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		expect(document.title).toBe(M.recetas.noEncontradaTitulo);
	});

	it('conserva el paso y lo marcado al volver con la tanda elegida', async () => {
		const harina = await guardarIngrediente('Harina');
		const id = await guardarReceta('Mezcla\nHornea');
		await agregarLinea(undefined, id, harina, 500, 'g');
		fijarUrl(id);
		const vista = montar();

		await page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda }).selectOptions('2');
		const etiqueta = textoDeIngrediente(1000, 'g', 'Harina');
		const casilla = page.getByRole('checkbox', { name: etiqueta });
		await expect.element(casilla).toBeInTheDocument();
		await expect
			.element(page.getByText(M.cocina.paraTandas(M.mercado.tandas(2), piezasEscaladas(12, 2))))
			.toBeInTheDocument();
		await casilla.click();
		await expect.element(casilla).toBeChecked();
		await page.getByRole('button', { name: M.cocina.botonSiguiente }).click();
		await expect.element(page.getByText(M.cocina.paso(2, 2, 'Hornea'))).toBeInTheDocument();

		await vista.unmount();
		vistas.splice(vistas.indexOf(vista), 1);
		montar();
		await expect.element(page.getByRole('checkbox', { name: etiqueta })).toBeChecked();
		await expect.element(page.getByText(M.cocina.paso(2, 2, 'Hornea'))).toBeInTheDocument();
		await expect
			.element(page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda }))
			.toHaveValue('2');
	});

	it('elegir El doble duplica las cantidades, desmarca y conserva el paso', async () => {
		const harina = await guardarIngrediente('Harina');
		const azucar = await guardarIngrediente('Azúcar');
		const id = await guardarReceta('Mezcla\nHornea\nRellenar\nEmpanar');
		await agregarLinea(undefined, id, harina, 500, 'g');
		await agregarLinea(undefined, id, azucar, 200, 'g');
		fijarUrl(id);
		montar();
		await expect
			.element(page.getByText(M.cocina.paraTandas(M.mercado.tandas(1), piezasEscaladas(12, 1))))
			.toBeInTheDocument();

		await page.getByRole('checkbox', { name: textoDeIngrediente(500, 'g', 'Harina') }).click();
		await page.getByRole('checkbox', { name: textoDeIngrediente(200, 'g', 'Azúcar') }).click();
		await page.getByRole('button', { name: M.cocina.botonSiguiente }).click();
		await page.getByRole('button', { name: M.cocina.botonSiguiente }).click();
		await expect.element(page.getByText(M.cocina.paso(3, 4, 'Rellenar'))).toBeInTheDocument();

		await page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda }).selectOptions('2');

		await expect
			.element(page.getByRole('checkbox', { name: textoDeIngrediente(1000, 'g', 'Harina') }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('checkbox', { name: textoDeIngrediente(400, 'g', 'Azúcar') }))
			.not.toBeChecked();
		await expect
			.element(page.getByRole('checkbox', { name: textoDeIngrediente(1000, 'g', 'Harina') }))
			.not.toBeChecked();
		await expect.element(page.getByText(M.cocina.paso(3, 4, 'Rellenar'))).toBeInTheDocument();
		await expect
			.element(page.getByText(M.cocina.paraTandas(M.mercado.tandas(2), piezasEscaladas(12, 2))))
			.toBeInTheDocument();
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.recetas.anuncioOtraCantidad(2, 24));
		expect(leerSesion(id)).toMatchObject({ tandas: 2, indice: 2, marcados: [] });
	});

	it('pone el desplegable detrás del título y el párrafo de tandas debajo', async () => {
		const id = await guardarReceta();
		fijarUrl(id);
		montar();

		const tituloLocator = page.getByRole('heading', {
			level: 1,
			name: M.cocina.titulo('Galletas')
		});
		await expect.element(tituloLocator).toBeInTheDocument();
		const titulo = tituloLocator.element();
		const selector = page.getByRole('combobox', { name: M.recetas.cantidadTandaLeyenda }).element();
		const parrafo = page
			.getByText(M.cocina.paraTandas(M.mercado.tandas(1), piezasEscaladas(12, 1)))
			.element();
		expect(
			Boolean(titulo.compareDocumentPosition(selector) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
		expect(
			Boolean(selector.compareDocumentPosition(parrafo) & Node.DOCUMENT_POSITION_FOLLOWING)
		).toBe(true);
	});

	it('pone los pasos antes de los ingredientes, y al revés si no hay pasos', async () => {
		const titulos = () => [...document.querySelectorAll('h2')].map((h2) => h2.textContent);
		fijarUrl(await guardarReceta('Mezcla\nHornea'));
		montar();
		await expect
			.element(page.getByRole('button', { name: M.cocina.botonSiguiente }))
			.toBeInTheDocument();
		expect(titulos()).toEqual([M.cocina.pasosTitulo, M.cocina.ingredientesTitulo]);
		await vistas.pop()!.unmount();

		fijarUrl(await guardarReceta('', 'Pan'));
		montar();
		await expect.element(page.getByText(M.cocina.sinPasos)).toBeInTheDocument();
		expect(titulos()).toEqual([M.cocina.ingredientesTitulo, M.cocina.pasosTitulo]);
	});

	it('recupera un temporizador guardado por la versión anterior con tandas', async () => {
		const id = await guardarReceta('Hornea 15 minutos.');
		fijarUrl(id);
		guardarTexto(
			'cocina-temporizador',
			JSON.stringify({
				recetaId: id,
				receta: 'Galletas',
				tandas: 2,
				texto: '15 minutos',
				fin: Date.now() + 900000
			})
		);
		recuperar();
		montar();
		vi.useFakeTimers();

		await expect.element(page.getByText(M.cocina.faltan('15:00'))).toBeInTheDocument();
		await page.getByRole('button', { name: M.cocina.botonDetener }).click();
	});

	it('avanza y retrocede un paso, lo anuncia y deja el foco en el botón', async () => {
		const id = await guardarReceta('Mezcla\nHornea\nEnfría');
		fijarUrl(id);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		await expect
			.element(page.getByRole('paragraph').filter({ hasText: M.cocina.paso(1, 3, 'Mezcla') }))
			.toBeInTheDocument();
		const siguiente = page.getByRole('button', { name: M.cocina.botonSiguiente });
		await siguiente.click();

		await expect
			.element(page.getByRole('paragraph').filter({ hasText: M.cocina.paso(2, 3, 'Hornea') }))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(siguiente.element());
		expect(reproducir).toHaveBeenCalledWith('paso');
		await esperar(() => {
			expect(region.textContent).toBe(M.cocina.paso(2, 3, 'Hornea'));
		});

		const anterior = page.getByRole('button', { name: M.cocina.botonAnterior });
		await anterior.click();
		await expect
			.element(page.getByRole('paragraph').filter({ hasText: M.cocina.paso(1, 3, 'Mezcla') }))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(anterior.element());
		await esperar(() => {
			expect(region.textContent).toBe(M.cocina.paso(1, 3, 'Mezcla'));
		});
	});

	it('en el primer paso avisa y no cambia de paso', async () => {
		const id = await guardarReceta('Mezcla\nHornea');
		fijarUrl(id);
		montar();

		await page.getByRole('button', { name: M.cocina.botonAnterior }).click();
		await expect.element(page.getByText(M.cocina.paso(1, 2, 'Mezcla'))).toBeInTheDocument();
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.cocina.primerPaso);
	});

	it('en el último paso Terminar avisa, suena y navega a la ficha', async () => {
		const id = await guardarReceta('Mezcla\nHornea');
		fijarUrl(id);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();

		await page.getByRole('button', { name: M.cocina.botonSiguiente }).click();
		const terminar = page.getByRole('button', { name: M.cocina.botonTerminar });
		await expect.element(terminar).toBeInTheDocument();
		await terminar.click();

		expect(obtenerAvisoVisible()?.mensaje).toBe(M.cocina.terminada);
		expect(reproducir).toHaveBeenCalledWith('terminado');
		expect(ir).toHaveBeenCalledWith(`/recetas/${id}`);
	});

	it('pide la pantalla encendida al montar y al volver a visible, y la suelta al desmontar', async () => {
		const liberar = vi.fn(() => Promise.resolve());
		const pedir = vi.fn(() => Promise.resolve({ release: liberar }));
		fijarWakeLock({ request: pedir });
		const id = await guardarReceta();
		fijarUrl(id);
		const vista = montar();

		await esperar(() => expect(pedir).toHaveBeenCalledWith('screen'));
		expect(pedir).toHaveBeenCalledTimes(1);
		document.dispatchEvent(new Event('visibilitychange'));
		await esperar(() => expect(pedir).toHaveBeenCalledTimes(2));

		await vista.unmount();
		vistas.splice(vistas.indexOf(vista), 1);
		expect(liberar).toHaveBeenCalled();
	});

	it('ignora el rechazo de wakeLock y funciona sin la API', async () => {
		const pedir = vi.fn(() => Promise.reject(new Error('sin permiso')));
		fijarWakeLock({ request: pedir });
		const id = await guardarReceta();
		fijarUrl(id);
		const vista = montar();
		await esperar(() => expect(pedir).toHaveBeenCalledWith('screen'));
		await vista.unmount();
		vistas.splice(vistas.indexOf(vista), 1);

		delete (navigator as unknown as { wakeLock?: unknown }).wakeLock;
		montar();
		await expect
			.element(page.getByRole('heading', { level: 1, name: M.cocina.titulo('Galletas') }))
			.toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const harina = await guardarIngrediente('Harina');
		const id = await guardarReceta('Mezcla\nHornea');
		await agregarLinea(undefined, id, harina, 500, 'g');
		fijarUrl(id);
		montar();
		await expect.element(page.getByText(M.cocina.paso(1, 2, 'Mezcla'))).toBeInTheDocument();

		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('pone en marcha el temporizador del paso, avisa al terminar y suena tres veces', async () => {
		const id = await guardarReceta('Hornea 15 minutos.');
		fijarUrl(id);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();
		const temporizador = page.getByRole('button', {
			name: M.cocina.botonTemporizador('15 minutos')
		});
		await expect.element(temporizador).toBeInTheDocument();
		vi.useFakeTimers();

		await temporizador.click();
		vi.advanceTimersByTime(50);
		await tick();
		expect(region.textContent).toBe(M.cocina.temporizadorEnMarcha('15 minutos'));
		expect(document.activeElement).toBe(temporizador.element());

		vi.advanceTimersByTime(60000);
		await tick();
		expect(parrafoCon(M.cocina.faltan('14:00'))).toBeDefined();
		expect(parrafoCon(M.cocina.faltan('14:00'))?.closest('[aria-live]')).toBeNull();

		vi.advanceTimersByTime(840000);
		await tick();
		expect(urgente.textContent).toBe(M.cocina.temporizadorTerminado('15 minutos'));
		expect(parrafoCon(M.cocina.temporizadorTerminado('15 minutos'))).toBeDefined();
		expect(llamadasTemporizador(reproducir)).toBe(1);

		vi.advanceTimersByTime(4000);
		expect(llamadasTemporizador(reproducir)).toBe(3);
		vi.advanceTimersByTime(10000);
		vi.useRealTimers();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('detener antes del fin calla las repeticiones y conserva el foco', async () => {
		const id = await guardarReceta('Hornea 15 minutos.');
		fijarUrl(id);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();
		vi.useFakeTimers();
		await page.getByRole('button', { name: M.cocina.botonTemporizador('15 minutos') }).click();
		await page.getByRole('button', { name: M.cocina.botonDetener }).click();
		vi.advanceTimersByTime(60);
		expect(region.textContent).toBe(M.cocina.temporizadorDetenido);
		expect(document.activeElement?.textContent).toBe(M.cocina.botonDetener);

		vi.advanceTimersByTime(905000);
		expect(llamadasTemporizador(reproducir)).toBe(0);
		expect(urgente.textContent).toBe('');
	});

	it('comprueba el fin al volver a visible si el intervalo se frenó', async () => {
		const id = await guardarReceta('Hornea 15 minutos.');
		fijarUrl(id);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
		await page.getByRole('button', { name: M.cocina.botonTemporizador('15 minutos') }).click();
		vi.setSystemTime(Date.now() + 900001);
		Object.defineProperty(document, 'visibilityState', {
			configurable: true,
			value: 'visible'
		});
		document.dispatchEvent(new Event('visibilitychange'));
		vi.advanceTimersByTime(50);

		expect(urgente.textContent).toBe(M.cocina.temporizadorTerminado('15 minutos'));
		expect(llamadasTemporizador(reproducir)).toBe(1);
		vi.advanceTimersByTime(10000);
	});

	it('un temporizador nuevo reemplaza al anterior y sigue al cambiar de paso', async () => {
		const id = await guardarReceta('Hornea 15 minutos.\nReposa 5 min');
		fijarUrl(id);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();
		vi.useFakeTimers();
		await page.getByRole('button', { name: M.cocina.botonTemporizador('15 minutos') }).click();

		await page.getByRole('button', { name: M.cocina.botonSiguiente }).click();
		await tick();
		expect(parrafoCon(M.cocina.faltan('15:00'))).toBeDefined();

		await page.getByRole('button', { name: M.cocina.botonTemporizador('5 min') }).click();
		vi.advanceTimersByTime(300050);
		await tick();
		expect(urgente.textContent).toBe(M.cocina.temporizadorTerminado('5 min'));
		expect(llamadasTemporizador(reproducir)).toBe(1);

		vi.advanceTimersByTime(600000);
		expect(llamadasTemporizador(reproducir)).toBe(3);
	});

	it('conserva el temporizador al salir de la pantalla, y avisa y suena al terminar', async () => {
		const id = await guardarReceta('Hornea 15 minutos.');
		fijarUrl(id);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		const vista = montar();
		vi.useFakeTimers();
		await page.getByRole('button', { name: M.cocina.botonTemporizador('15 minutos') }).click();

		await vista.unmount();
		vistas.splice(vistas.indexOf(vista), 1);
		vi.advanceTimersByTime(900050);

		expect(llamadasTemporizador(reproducir)).toBe(1);
		expect(urgente.textContent).toBe(
			M.cocina.temporizadorTerminado(M.cocina.avisoTemporizador('15 minutos', 'Galletas'))
		);
		vi.advanceTimersByTime(4000);
		expect(llamadasTemporizador(reproducir)).toBe(3);
	});

	it('iniciar otro temporizador calla las repeticiones del anterior ya terminado', async () => {
		const id = await guardarReceta('Hornea 15 minutos.');
		fijarUrl(id);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		montar();
		vi.useFakeTimers();
		const boton = page.getByRole('button', { name: M.cocina.botonTemporizador('15 minutos') });
		await boton.click();

		vi.advanceTimersByTime(900050);
		await tick();
		expect(llamadasTemporizador(reproducir)).toBe(1);

		await boton.click();
		vi.advanceTimersByTime(10000);
		expect(llamadasTemporizador(reproducir)).toBe(1);
	});

	it('Empezar de nuevo vuelve al primer paso, desmarca, lo anuncia, enfoca el título y no toca el temporizador', async () => {
		const harina = await guardarIngrediente('Harina');
		const id = await guardarReceta('Mezcla\nHornea 15 minutos.');
		await agregarLinea(undefined, id, harina, 500, 'g');
		fijarUrl(id);
		montar();
		vi.useFakeTimers();
		const etiqueta = textoDeIngrediente(500, 'g', 'Harina');
		const casilla = page.getByRole('checkbox', { name: etiqueta });
		await casilla.click();
		await page.getByRole('button', { name: M.cocina.botonSiguiente }).click();
		await page.getByRole('button', { name: M.cocina.botonTemporizador('15 minutos') }).click();

		const reiniciar = page.getByRole('button', { name: M.cocina.botonReiniciar });
		await expect.element(reiniciar).toBeInTheDocument();
		await reiniciar.click();

		await expect.element(page.getByText(M.cocina.paso(1, 2, 'Mezcla'))).toBeInTheDocument();
		await expect.element(casilla).not.toBeChecked();
		await expect.element(reiniciar).not.toBeInTheDocument();
		await expect.element(page.getByText(M.cocina.faltan('15:00'))).toBeInTheDocument();
		const titulo = page.getByRole('heading', { level: 1, name: M.cocina.titulo('Galletas') });
		await esperar(() => expect(document.activeElement).toBe(titulo.element()));
		vi.advanceTimersByTime(50);
		expect(region.textContent).toBe(M.cocina.reiniciada);
	});

	it('marcar un ingrediente o pasar de paso no mueve lo que se está tocando', async () => {
		const harina = await guardarIngrediente('Harina');
		const id = await guardarReceta('Mezcla\nHornea\nEnfría');
		await agregarLinea(undefined, id, harina, 500, 'g');
		fijarUrl(id);
		montar();
		const casilla = page.getByRole('checkbox', { name: textoDeIngrediente(500, 'g', 'Harina') });
		const siguiente = page.getByRole('button', { name: M.cocina.botonSiguiente });
		const reiniciar = page.getByRole('button', { name: M.cocina.botonReiniciar });
		const arriba = (boton: typeof casilla) =>
			boton.element().getBoundingClientRect().top + window.scrollY;
		await expect.element(siguiente).toBeInTheDocument();

		const casillaAntes = arriba(casilla);
		await casilla.click();
		await expect.element(reiniciar).toBeInTheDocument();
		expect(arriba(casilla)).toBe(casillaAntes);

		await casilla.click();
		await expect.element(reiniciar).not.toBeInTheDocument();
		const siguienteAntes = arriba(siguiente);
		await siguiente.click();
		await expect.element(reiniciar).toBeInTheDocument();
		expect(arriba(siguiente)).toBe(siguienteAntes);
	});
});
