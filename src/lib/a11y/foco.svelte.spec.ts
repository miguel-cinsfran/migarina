import { afterEach, describe, expect, it } from 'vitest';
import {
	consumirSupresionAnuncioDeRuta,
	enfocarEncabezado,
	enfocarLlegada,
	prepararLlegada,
	reaplicarFocoPendiente,
	resetearSupresionAnuncioDeRuta
} from './foco';

afterEach(() => {
	prepararLlegada(null);
	reaplicarFocoPendiente();
	resetearSupresionAnuncioDeRuta();
	document.body.innerHTML = '';
});

describe('foco al cambiar de seccion', () => {
	it('deja el foco en el encabezado de la pantalla', () => {
		document.body.innerHTML = '<h1 tabindex="-1">Recetas</h1><p>algo</p>';

		expect(enfocarEncabezado(document)).toBe(true);
		expect(document.activeElement?.textContent).toBe('Recetas');
	});

	it('funciona aunque la pantalla se haya olvidado del tabindex', () => {
		document.body.innerHTML = '<h1>Mercancías</h1>';

		expect(enfocarEncabezado(document)).toBe(true);
		expect(document.querySelector('h1')?.getAttribute('tabindex')).toBe('-1');
	});

	it('no rompe cuando la pantalla no tiene encabezado', () => {
		document.body.innerHTML = '<p>sin encabezado</p>';

		expect(enfocarEncabezado(document)).toBe(false);
	});

	it('deja una supresión que se consume una sola vez', () => {
		document.body.innerHTML = '<h1 tabindex="-1">Recetas</h1>';
		enfocarEncabezado(document);

		expect(consumirSupresionAnuncioDeRuta()).toBe(true);
		expect(consumirSupresionAnuncioDeRuta()).toBe(false);
	});

	it('reaplica el foco pendiente si quedó en el cuerpo', () => {
		document.body.innerHTML = '<h1 tabindex="-1">Recetas</h1>';
		enfocarEncabezado(document);
		const encabezado = document.querySelector('h1') as HTMLElement;
		encabezado.blur();
		expect(document.activeElement).toBe(document.body);

		expect(reaplicarFocoPendiente()).toBe(true);
		expect(document.activeElement).toBe(encabezado);
	});

	it('no quita el foco de otro control', () => {
		document.body.innerHTML = '<h1 tabindex="-1">Recetas</h1><button>Aceptar</button>';
		enfocarEncabezado(document);
		const boton = document.querySelector('button') as HTMLButtonElement;
		boton.focus();

		expect(reaplicarFocoPendiente()).toBe(true);
		expect(document.activeElement).toBe(boton);
	});

	it('devuelve falso si el encabezado pendiente salió del documento', () => {
		document.body.innerHTML = '<h1 tabindex="-1">Recetas</h1>';
		enfocarEncabezado(document);
		document.querySelector('h1')?.remove();

		expect(reaplicarFocoPendiente()).toBe(false);
	});

	it('devuelve verdadero si no hay foco pendiente', () => {
		expect(reaplicarFocoPendiente()).toBe(true);
	});

	it('enfoca la fila que abrió la pantalla que se dejó', () => {
		document.body.innerHTML =
			'<main><h1>Ingredientes</h1><button data-abre="/ingredientes/i13">Óregano</button></main>';
		const fila = document.querySelector('button') as HTMLButtonElement;
		prepararLlegada('/ingredientes/i13');

		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(fila);
	});

	it('encuentra un enlace aunque la ruta llevara una consulta', () => {
		document.body.innerHTML =
			'<main><h1>Galletas</h1><a href="/recetas/r1/cocinar?tandas=2">Cocinar</a></main>';
		const enlace = document.querySelector('a') as HTMLAnchorElement;
		prepararLlegada('/recetas/r1/cocinar');

		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(enlace);
	});

	it('encuentra la fila si aparece en una segunda llamada', () => {
		document.body.innerHTML = '<main><h1>Ingredientes</h1></main>';
		const encabezado = document.querySelector('h1') as HTMLElement;
		const fila = document.createElement('button');
		fila.setAttribute('data-abre', '/ingredientes/i13');
		prepararLlegada('/ingredientes/i13');

		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(encabezado);

		document.querySelector('main')?.appendChild(fila);

		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(fila);
	});

	it('deja el foco en el h1 si no hay ninguna fila que abra la ruta', () => {
		document.body.innerHTML = '<main><h1>Ingredientes</h1><button>Otra cosa</button></main>';
		const encabezado = document.querySelector('h1') as HTMLElement;
		prepararLlegada('/ingredientes/i13');

		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(encabezado);
	});

	it('una segunda llamada en la misma llegada no mueve el foco del enlace', () => {
		document.body.innerHTML =
			'<main><h1>Galletas</h1><a href="/recetas/r1/cocinar?tandas=0.25">Preparar Betún</a></main>';
		const enlace = document.querySelector('a') as HTMLAnchorElement;
		const encabezado = document.querySelector('h1') as HTMLElement;
		prepararLlegada('/recetas/r1/cocinar');

		expect(enfocarLlegada()).toBe(true);
		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(enlace);

		prepararLlegada(null);
		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(encabezado);
	});
});
