import { afterEach, describe, expect, it, vi } from 'vitest';
import { avisar, resetearAvisoVisible } from './avisar.svelte';
import { anunciarCambioDeRuta } from './anuncio-de-ruta';
import {
	enfocarEncabezado,
	enfocarLlegada,
	prepararLlegada,
	reaplicarFocoPendiente,
	resetearSupresionAnuncioDeRuta
} from './foco';

const tituloInicial = document.title;
const rutaInicial = location.pathname;

function ponerRegion(): HTMLElement {
	document.body.innerHTML =
		'<div id="live-polite" aria-live="polite" aria-atomic="true" class="sr-only"></div>';
	return document.getElementById('live-polite') as HTMLElement;
}

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
	prepararLlegada(null);
	reaplicarFocoPendiente();
	resetearSupresionAnuncioDeRuta();
	resetearAvisoVisible();
	document.body.innerHTML = '';
	document.title = tituloInicial;
	history.replaceState({}, '', rutaInicial);
});

describe('anuncio al cambiar de ruta', () => {
	it('no anuncia cuando el foco ya está en el encabezado', async () => {
		vi.useFakeTimers();
		const region = ponerRegion();
		document.body.insertAdjacentHTML('beforeend', '<h1 tabindex="-1">Pedido de Ana Pérez</h1>');
		document.title = 'Pedido de Ana Pérez';
		enfocarEncabezado();

		await anunciarCambioDeRuta(300);
		await vi.advanceTimersByTimeAsync(100);

		expect(region.textContent).toBe('');
	});

	it('anuncia el título cuando hay un encabezado sin foco', async () => {
		vi.useFakeTimers();
		const region = ponerRegion();
		document.body.insertAdjacentHTML('beforeend', '<h1 tabindex="-1">Recetas</h1>');
		document.title = 'Recetas';

		await anunciarCambioDeRuta(300);
		await vi.advanceTimersByTimeAsync(60);

		expect(region.textContent).toBe('Recetas');
	});

	it('no anuncia si el encabezado aparece y se enfoca durante la espera', async () => {
		vi.useFakeTimers();
		const region = ponerRegion();
		document.title = 'Pedido no encontrado';

		const promesa = anunciarCambioDeRuta(300);
		await vi.advanceTimersByTimeAsync(100);
		document.body.insertAdjacentHTML('beforeend', '<h1 tabindex="-1">Pedido de Ana Pérez</h1>');
		document.title = 'Pedido de Ana Pérez';
		enfocarEncabezado();
		await vi.advanceTimersByTimeAsync(250);
		await promesa;

		expect(region.textContent).toBe('');
	});

	it('anuncia el título vigente al vencer el tope sin encabezado', async () => {
		vi.useFakeTimers();
		const region = ponerRegion();
		document.title = 'Pedido no encontrado';

		const promesa = anunciarCambioDeRuta(300);
		await vi.advanceTimersByTimeAsync(200);
		document.title = 'Recetas';
		await vi.advanceTimersByTimeAsync(150);
		await promesa;

		expect(region.textContent).toBe('Recetas');
	});

	it('no anuncia si la ruta cambia durante la espera', async () => {
		vi.useFakeTimers();
		const region = ponerRegion();
		document.title = 'Pedido no encontrado';

		const promesa = anunciarCambioDeRuta(300);
		await vi.advanceTimersByTimeAsync(100);
		history.pushState({}, '', '/otra-ruta');
		document.title = 'Otra pantalla';
		await vi.advanceTimersByTimeAsync(300);
		await promesa;

		expect(region.textContent).toBe('');
	});

	it('anuncia el título cuando el foco quedó en la fila', async () => {
		vi.useFakeTimers();
		const region = ponerRegion();
		document.body.insertAdjacentHTML(
			'beforeend',
			'<main><h1>Ingredientes</h1><button data-abre="/ingredientes/i13">Óregano</button></main>'
		);
		document.title = 'Ingredientes';
		prepararLlegada('/ingredientes/i13');
		enfocarLlegada();

		await anunciarCambioDeRuta(300);
		await vi.advanceTimersByTimeAsync(60);

		expect(region.textContent).toBe('Ingredientes');
	});

	it('anuncia el título si la pantalla cargó tarde y el foco quedó en la fila', async () => {
		vi.useFakeTimers();
		const region = ponerRegion();
		document.title = 'Ingredientes';
		prepararLlegada('/ingredientes/i13');

		const promesa = anunciarCambioDeRuta(300);
		await vi.advanceTimersByTimeAsync(100);
		document.body.insertAdjacentHTML(
			'beforeend',
			'<main><h1>Ingredientes</h1><button data-abre="/ingredientes/i13">Óregano</button></main>'
		);
		enfocarLlegada();
		await vi.advanceTimersByTimeAsync(250);
		await promesa;

		expect(region.textContent).toBe('Ingredientes');
	});

	it('no tapa un aviso recién dado con el título de la pantalla', async () => {
		vi.useFakeTimers();
		const region = ponerRegion();
		document.body.insertAdjacentHTML(
			'beforeend',
			'<main><h1>Ingredientes</h1><button data-abre="/ingredientes/i13">Óregano</button></main>'
		);
		document.title = 'Ingredientes';
		prepararLlegada('/ingredientes/i13');
		enfocarLlegada();
		avisar('Se agregó Óregano.');

		await anunciarCambioDeRuta(300);
		await vi.advanceTimersByTimeAsync(1000);

		expect(region.textContent).toBe('Se agregó Óregano.');
	});

	it('no anuncia el título cuando el aviso sigue esperando pasados 1200 ms por un cambio de foco', async () => {
		vi.useFakeTimers();
		const region = ponerRegion();
		document.body.insertAdjacentHTML(
			'beforeend',
			'<main><h1>Ingredientes</h1><button data-abre="/ingredientes/i13">Óregano</button></main>'
		);
		document.title = 'Ingredientes';
		prepararLlegada('/ingredientes/i13');
		enfocarLlegada();
		avisar('Se agregó Óregano.');

		await vi.advanceTimersByTimeAsync(700);
		document.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
		await vi.advanceTimersByTimeAsync(500);

		await anunciarCambioDeRuta(300);
		await vi.advanceTimersByTimeAsync(60);
		expect(region.textContent).toBe('');
		await vi.advanceTimersByTimeAsync(440);

		expect(region.textContent).toBe('Se agregó Óregano.');
	});
});
