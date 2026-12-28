import 'fake-indexeddb/auto';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
import { resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import {
	agregarLinea,
	agregarLineaDePedido,
	crearIngrediente,
	crearMercancia,
	crearPedido,
	crearReceta,
	registrarCompra
} from '$lib/datos/consultas';
import { db } from '$lib/datos/db';
import { guardarListaGuardada, leerListaGuardada } from '$lib/mercado/lista-guardada';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { sonido } from '$lib/sonido/sonido';
import Pagina from './+page.svelte';

const compartir = vi.hoisted(() =>
	vi.fn(async (): Promise<'copiado' | 'compartido' | 'cancelado' | 'fallo'> => 'copiado')
);
vi.mock('$lib/interfaz/compartir', () => ({ compartirTexto: compartir }));

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

async function sembrar() {
	const harina = await crearIngrediente(undefined, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 3000
	});
	const pan = await crearReceta(undefined, {
		nombre: 'Pan',
		piezas: 10,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(undefined, pan, harina, 500, 'g');
	const tuppers = await crearMercancia(undefined, 'Tuppers', null);
	await registrarCompra(undefined, tuppers, 10, 2000, [], 10);
	return { harina, pan, tuppers };
}

async function pedidoCon(tipo: 'receta' | 'mercancia', refId: string, cantidad: number) {
	const id = await crearPedido(undefined, {
		clienteId: null,
		fechaEntrega: '',
		adelantoCentavos: 0,
		notas: ''
	});
	await agregarLineaDePedido(undefined, id, { tipo, refId, cantidad });
	return id;
}

function montar() {
	const vista = render(Pagina);
	vistas.push(vista);
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	localStorage.clear();
	compartir.mockReset();
	await Promise.all([
		db.pedidos.clear(),
		db.lineasDePedido.clear(),
		db.recetas.clear(),
		db.lineasDeReceta.clear(),
		db.ingredientes.clear(),
		db.mercancias.clear(),
		db.compras.clear(),
		db.gastosDeCompra.clear()
	]);
	limpiarAvisoVisible();
	resetearSupresionAnuncioDeRuta();
	vi.restoreAllMocks();
});

describe('lista del mercado con pedidos pendientes', () => {
	it('usa los pedidos pendientes y muestra la lista con las mercancías de una vez', async () => {
		const { pan, tuppers } = await sembrar();
		await pedidoCon('receta', pan, 10);
		await pedidoCon('mercancia', tuppers, 2);
		await pedidoCon('mercancia', tuppers, 1);
		montar();

		await page.getByRole('button', { name: M.mercado.botonPendientes }).click();

		await expect.element(page.getByText('De los pedidos, además: 3 Tuppers.')).toBeInTheDocument();
		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 500 gramos, unos $15.00.' }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Total estimado: $15.00.')).toBeInTheDocument();
		await expect.poll(() => document.activeElement?.id).toBe('que-comprar');
	});

	it('muestra solo las mercancías, sin total, cuando los pedidos no llevan recetas', async () => {
		const { tuppers } = await sembrar();
		await pedidoCon('mercancia', tuppers, 3);
		montar();

		await page.getByRole('button', { name: M.mercado.botonPendientes }).click();

		await expect.element(page.getByText('De los pedidos, además: 3 Tuppers.')).toBeInTheDocument();
		expect(page.getByText(/Total estimado/).elements()).toEqual([]);
		await expect.poll(() => document.activeElement?.id).toBe('que-comprar');
		expect(obtenerAvisoVisible()).toBeNull();
	});

	it('avisa cuando los pedidos pendientes no llevan productos', async () => {
		await crearPedido(undefined, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		montar();

		await page.getByRole('button', { name: M.mercado.botonPendientes }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()).toMatchObject({
				mensaje: 'Los pedidos pendientes no llevan productos.'
			})
		);
	});

	it('calcular a mano no muestra las mercancías de los pedidos', async () => {
		const { pan, tuppers } = await sembrar();
		await pedidoCon('receta', pan, 10);
		await pedidoCon('mercancia', tuppers, 3);
		montar();

		await expect
			.element(page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }))
			.toBeInTheDocument();
		await page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }).fill('1');
		await page.getByRole('button', { name: M.mercado.botonCalcular }).click();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 500 gramos, unos $15.00.' }))
			.toBeInTheDocument();
		expect(page.getByText('De los pedidos, además: 3 Tuppers.')).not.toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const { pan, tuppers } = await sembrar();
		await pedidoCon('receta', pan, 10);
		await pedidoCon('mercancia', tuppers, 3);
		montar();

		await page.getByRole('button', { name: M.mercado.botonPendientes }).click();
		await expect.element(page.getByText('De los pedidos, además: 3 Tuppers.')).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});

describe('lista del mercado guardada', () => {
	it('sigue ahí al salir y volver, sin mostrar antes los campos de tandas', async () => {
		const { pan } = await sembrar();
		montar();

		await page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }).fill('3');
		await page.getByRole('button', { name: M.mercado.botonCalcular }).click();
		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 1.5 kilos, unos $45.00.' }))
			.toBeInTheDocument();
		await expect.poll(() => document.activeElement?.id).toBe('que-comprar');

		for (const vista of vistas.splice(0)) await vista.unmount();
		montar();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 1.5 kilos, unos $45.00.' }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Falta 1 de 1.')).toBeInTheDocument();
		expect(
			page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }).elements()
		).toEqual([]);
		expect(leerListaGuardada()?.tandas).toEqual({ [pan]: '3' });
	});

	it('conserva el orden pedido: qué comprar, progreso, casillas, total, fila y botones', async () => {
		const { harina, pan } = await sembrar();
		const azucar = await crearIngrediente(undefined, {
			nombre: 'Azúcar',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 2000
		});
		await agregarLinea(undefined, pan, azucar, 200, 'g');
		guardarListaGuardada({
			tandas: { [pan]: '3' },
			mercancias: [],
			enCasa: { [harina]: 2000 },
			marcados: {}
		});
		montar();

		await expect.element(page.getByText('Alcanza con lo que hay: Harina.')).toBeInTheDocument();
		const textos = [...document.querySelectorAll('h1, h2, p, button, li')].map(
			(nodo) => nodo.textContent ?? ''
		);
		const pos = (fragmento: string) => textos.findIndex((texto) => texto.includes(fragmento));
		expect(pos('Qué comprar')).toBeLessThan(pos('Falta 1 de 1.'));
		expect(pos('Falta 1 de 1.')).toBeLessThan(pos('600 gramos'));
		expect(pos('600 gramos')).toBeLessThan(pos('Total estimado: $12.00.'));
		expect(pos('Total estimado: $12.00.')).toBeLessThan(pos('Alcanza con lo que hay: Harina.'));
		expect(pos('Alcanza con lo que hay: Harina.')).toBeLessThan(pos(M.mercado.loQueYaHay));
		expect(pos(M.mercado.loQueYaHay)).toBeLessThan(pos(M.mercado.botonCompartir));
		expect(pos(M.mercado.botonCompartir)).toBeLessThan(pos(M.mercado.botonCambiarTandas));
		expect(pos(M.mercado.botonCambiarTandas)).toBeLessThan(pos(M.mercado.botonEmpezarOtra));
		expect(page.getByRole('checkbox', { name: /Harina/ }).elements()).toEqual([]);
		await expect
			.element(page.getByRole('button', { name: `${M.mercado.loQueYaHay}: 1 ingrediente` }))
			.toBeInTheDocument();
	});

	it('resta lo que hay en casa y comparte lo que queda por comprar', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '3' },
			mercancias: [],
			enCasa: { [harina]: 500 },
			marcados: {}
		});
		montar();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 1 kilo, unos $30.00.' }))
			.toBeInTheDocument();
		await expect.element(page.getByText('Total estimado: $30.00.')).toBeInTheDocument();
		await page.getByRole('button', { name: M.mercado.botonCompartir }).click();

		await esperar(() => expect(compartir).toHaveBeenCalledOnce());
		expect(compartir.mock.calls[0]).toEqual([
			'Lista del mercado\nHarina: 1 kilo\nTotal estimado: $30.00'
		]);
	});

	it('comparte lo marcado igual que lo sin marcar', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '3' },
			mercancias: [],
			enCasa: { [harina]: 500 },
			marcados: { [`ingrediente:${harina}`]: 1000 }
		});
		montar();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 1 kilo, unos $30.00.' }))
			.toBeChecked();
		await page.getByRole('button', { name: M.mercado.botonCompartir }).click();

		await esperar(() => expect(compartir).toHaveBeenCalledOnce());
		expect(compartir.mock.calls[0]).toEqual([
			'Lista del mercado\nHarina: 1 kilo\nTotal estimado: $30.00'
		]);
	});

	it('no ofrece compartir cuando no queda nada que comprar', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: { [harina]: 2000 },
			marcados: {}
		});
		montar();

		await expect.element(page.getByText('Alcanza con lo que hay: Harina.')).toBeInTheDocument();
		expect(page.getByRole('button', { name: M.mercado.botonCompartir }).elements()).toEqual([]);
		await expect
			.element(page.getByRole('button', { name: `${M.mercado.loQueYaHay}: 1 ingrediente` }))
			.toBeInTheDocument();
	});

	it('conserva lo marcado al desmontar y montar la pantalla', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: {},
			marcados: {}
		});
		montar();

		const casilla = page.getByRole('checkbox', { name: 'Harina: 500 gramos, unos $15.00.' });
		await casilla.click();
		await expect.element(casilla).toBeChecked();
		await expect.element(page.getByText('Ya está todo.')).toBeInTheDocument();
		expect(leerListaGuardada()?.marcados).toEqual({ [`ingrediente:${harina}`]: 500 });

		for (const vista of vistas.splice(0)) await vista.unmount();
		montar();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 500 gramos, unos $15.00.' }))
			.toBeChecked();
	});

	it('desmarca si ahora falta más que al marcar y sigue marcado si falta menos', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '2' },
			mercancias: [],
			enCasa: {},
			marcados: { [`ingrediente:${harina}`]: 1000 }
		});
		montar();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 1 kilo, unos $30.00.' }))
			.toBeChecked();
		await page.getByRole('button', { name: M.mercado.botonCambiarTandas }).click();
		await page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }).fill('2.4');
		await page.getByRole('button', { name: M.mercado.botonCalcular }).click();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 1.2 kilos, unos $36.00.' }))
			.not.toBeChecked();

		await page.getByRole('button', { name: M.mercado.botonCambiarTandas }).click();
		await page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }).fill('1.6');
		await page.getByRole('button', { name: M.mercado.botonCalcular }).click();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 800 gramos, unos $24.00.' }))
			.toBeChecked();
	});

	it('cambiar las tandas conserva lo escrito en casa y lo marcado', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: { [harina]: 200 },
			marcados: { [`ingrediente:${harina}`]: 300 }
		});
		montar();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 300 gramos, unos $9.00.' }))
			.toBeChecked();
		await page.getByRole('button', { name: M.mercado.botonCambiarTandas }).click();
		await expect
			.element(page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }))
			.toHaveValue('1');
		await page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }).fill('2');
		await page.getByRole('button', { name: M.mercado.botonCalcular }).click();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 800 gramos, unos $24.00.' }))
			.toBeInTheDocument();
		expect(leerListaGuardada()?.enCasa).toEqual({ [harina]: 200 });
		expect(leerListaGuardada()?.marcados).toEqual({ [`ingrediente:${harina}`]: 300 });
	});

	it('cancelar y el atrás vuelven a la lista sin cambiar nada, con el foco en Cambiar las tandas', async () => {
		const { pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: {},
			marcados: {}
		});
		montar();

		const abrir = page.getByRole('button', { name: M.mercado.botonCambiarTandas });
		await abrir.click();
		await page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }).fill('5');
		await page.getByRole('button', { name: M.comun.botonCancelar }).click();

		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 500 gramos, unos $15.00.' }))
			.toBeInTheDocument();
		expect(document.activeElement?.textContent).toContain(M.mercado.botonCambiarTandas);
		expect(leerListaGuardada()?.tandas).toEqual({ [pan]: '1' });

		await abrir.click();
		await page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }).fill('4');
		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);

		expect(evento.defaultPrevented).toBe(true);
		await esperar(() =>
			expect(document.activeElement?.textContent).toContain(M.mercado.botonCambiarTandas)
		);
		expect(leerListaGuardada()?.tandas).toEqual({ [pan]: '1' });
	});

	it('empezar otra lista sin nada que perder borra sin preguntar', async () => {
		const { pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: {},
			marcados: {}
		});
		montar();

		await page.getByRole('button', { name: M.mercado.botonEmpezarOtra }).click();

		await expect
			.element(page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }))
			.toBeInTheDocument();
		expect(leerListaGuardada()).toBeNull();
		expect(page.getByText(M.mercado.preguntaOtraLista).elements()).toEqual([]);
	});

	it('pregunta antes si hay algo marcado o escrito en casa y no borra al cancelar', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: { [harina]: 200 },
			marcados: {}
		});
		montar();

		const boton = page.getByRole('button', { name: M.mercado.botonEmpezarOtra });
		await boton.click();
		await expect.element(page.getByText(M.mercado.preguntaOtraLista)).toBeInTheDocument();
		expect(document.activeElement?.textContent).toContain(M.mercado.preguntaOtraLista);
		await page.getByRole('button', { name: M.comun.botonCancelar }).click();
		expect(document.activeElement?.textContent).toContain(M.mercado.botonEmpezarOtra);
		expect(leerListaGuardada()?.enCasa).toEqual({ [harina]: 200 });

		const evento = new CustomEvent('volveratras', { cancelable: true });
		await boton.click();
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(true);
		await esperar(() =>
			expect(document.activeElement?.textContent).toContain(M.mercado.botonEmpezarOtra)
		);
		expect(leerListaGuardada()?.enCasa).toEqual({ [harina]: 200 });

		await boton.click();
		await page.getByRole('button', { name: M.mercado.botonSiEmpezar }).click();
		await expect
			.element(page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }))
			.toBeInTheDocument();
		expect(leerListaGuardada()).toBeNull();
	});

	it('abre como si no hubiera lista cuando el almacenamiento está roto', async () => {
		await sembrar();
		localStorage.setItem('mercado', '{roto');
		montar();

		await expect
			.element(page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }))
			.toBeInTheDocument();
		expect(page.getByRole('button', { name: M.mercado.botonEmpezarOtra }).elements()).toEqual([]);
	});

	it('abre aunque un ingrediente de la lista haya sido borrado después', async () => {
		const { harina, pan } = await sembrar();
		const sal = await crearIngrediente(undefined, {
			nombre: 'Sal',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 1000
		});
		await agregarLinea(undefined, pan, sal, 10, 'g');
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: { [harina]: 100 },
			marcados: {}
		});
		await db.ingredientes.delete(sal);
		montar();

		await expect.element(page.getByRole('heading', { name: 'Qué comprar' })).toBeInTheDocument();
		await expect
			.element(page.getByText('Algunas recetas usan ingredientes que ya no existen.'))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('checkbox', { name: 'Harina: 400 gramos, unos $12.00.' }))
			.toBeInTheDocument();
	});

	it('no tiene violaciones de accesibilidad con la lista guardada', async () => {
		const { pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [{ refId: 'tuppers', nombre: 'Tuppers', cantidad: 3 }],
			enCasa: {},
			marcados: {}
		});
		montar();

		await expect.element(page.getByText('De los pedidos, además: 3 Tuppers.')).toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('al cambiar las tandas lleva el foco al primer campo', async () => {
		const { pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: {},
			marcados: {}
		});
		montar();

		await expect
			.element(page.getByRole('button', { name: M.mercado.botonCambiarTandas }))
			.toBeInTheDocument();
		await page.getByRole('button', { name: M.mercado.botonCambiarTandas }).click();

		await expect
			.element(page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }))
			.toBeInTheDocument();
		expect(document.activeElement?.id).toBe(`tandas-${pan}`);
	});

	it('marcar y desmarcar reproducen los sonidos marcado y desmarcado', async () => {
		const { pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: {},
			marcados: {}
		});
		montar();

		const casilla = page.getByRole('checkbox', { name: 'Harina: 500 gramos, unos $15.00.' });
		await expect.element(casilla).toBeInTheDocument();
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await casilla.click();
		expect(reproducir).toHaveBeenCalledWith('marcado');
		await casilla.click();
		expect(reproducir).toHaveBeenCalledWith('desmarcado');
	});

	it('calcular sin tandas no guarda lista, avisa y suena error', async () => {
		await sembrar();
		montar();

		const reproducir = vi.spyOn(sonido, 'reproducir');
		await page.getByRole('button', { name: M.mercado.botonCalcular }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(M.mercado.listaVacia));
		expect(reproducir).toHaveBeenCalledWith('error');
		expect(leerListaGuardada()).toBeNull();
		await expect
			.element(page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') }))
			.toBeInTheDocument();
	});

	it('calcular sin tandas al cambiar las tandas no pisa la lista guardada', async () => {
		const { harina, pan } = await sembrar();
		const guardada = {
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: { [harina]: 100 },
			marcados: {}
		};
		guardarListaGuardada(guardada);
		montar();

		await expect
			.element(page.getByRole('button', { name: M.mercado.botonCambiarTandas }))
			.toBeInTheDocument();
		await page.getByRole('button', { name: M.mercado.botonCambiarTandas }).click();
		const campo = page.getByRole('textbox', { name: M.mercado.etiquetaTandasDe('Pan') });
		await expect.element(campo).toHaveValue('1');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await campo.fill('');
		await page.getByRole('button', { name: M.mercado.botonCalcular }).click();

		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(M.mercado.listaVacia));
		expect(reproducir).toHaveBeenCalledWith('error');
		expect(leerListaGuardada()).toEqual(guardada);
		await expect
			.element(page.getByRole('button', { name: M.comun.botonCancelar }))
			.toBeInTheDocument();
	});

	it('el botón que confirma Empezar otra usa boton-principal', async () => {
		const { harina, pan } = await sembrar();
		guardarListaGuardada({
			tandas: { [pan]: '1' },
			mercancias: [],
			enCasa: { [harina]: 100 },
			marcados: {}
		});
		montar();

		await expect
			.element(page.getByRole('button', { name: M.mercado.botonEmpezarOtra }))
			.toBeInTheDocument();
		await page.getByRole('button', { name: M.mercado.botonEmpezarOtra }).click();

		const boton = page.getByRole('button', { name: M.mercado.botonSiEmpezar }).element();
		expect(boton.className).toContain('boton-principal');
	});
});
