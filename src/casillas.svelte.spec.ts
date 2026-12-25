import './app.css';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import GrupoDeOpciones from './lib/componentes/GrupoDeOpciones.svelte';
import SeleccionDeDecoraciones from './lib/componentes/SeleccionDeDecoraciones.svelte';
import type { DecoracionGuardada } from './lib/datos/db';
import type { Moneda } from './lib/dominio/tipos';

const nombreLargo =
	'500 gramos de Mantequilla sin sal de la marca que venden en el mercado de abastos';
const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const decoraciones: DecoracionGuardada[] = [
	{ id: 'larga', nombre: nombreLargo, precioCentavos: 3500, creadoEn: 1 }
];

const vistas: ReturnType<typeof render>[] = [];
let anchoInicial = 0;
let altoInicial = 0;

function montar(componente: Parameters<typeof render>[0], props: Record<string, unknown>) {
	const vista = render(componente, props);
	vistas.push(vista);
	return vista;
}

function colorDeToken(token: string): string {
	const sonda = document.createElement('span');
	sonda.style.backgroundColor = `var(${token})`;
	document.body.appendChild(sonda);
	const color = getComputedStyle(sonda).backgroundColor;
	sonda.remove();
	return color;
}

function formaDelDibujo(nodo: Element): string {
	const antes = getComputedStyle(nodo, '::before');
	const despues = getComputedStyle(nodo, '::after');
	return [
		antes.width,
		antes.height,
		antes.borderTopWidth,
		antes.borderRadius,
		despues.content,
		despues.display,
		despues.borderBottomWidth,
		despues.borderRightWidth,
		despues.transform
	].join('|');
}

beforeAll(async () => {
	anchoInicial = window.innerWidth;
	altoInicial = window.innerHeight;
	await page.viewport(360, 640);
});

afterAll(async () => {
	await page.viewport(anchoInicial, altoInicial);
});

afterEach(() => {
	for (const vista of vistas.splice(0)) vista.unmount();
	document.documentElement.removeAttribute('data-tema');
});

describe('casillas y botones de opción', () => {
	it('ocupan 44 por 44 con un nombre de más de 60 letras a 360 píxeles', () => {
		expect(nombreLargo.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '').length).toBeGreaterThan(60);
		expect(window.innerWidth).toBe(360);

		montar(GrupoDeOpciones, {
			leyenda: 'Elige una opción',
			nombre: 'prueba',
			opciones: [{ valor: 'larga', etiqueta: nombreLargo }],
			valor: ''
		});
		const opcion = document.querySelector('input[type="radio"]') as HTMLInputElement;
		const rectOpcion = opcion.getBoundingClientRect();
		expect(rectOpcion.width).toBe(44);
		expect(rectOpcion.height).toBe(44);

		montar(SeleccionDeDecoraciones, {
			decoraciones,
			marcadas: [],
			moneda,
			onCambiar: vi.fn()
		});
		const casilla = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
		const rectCasilla = casilla.getBoundingClientRect();
		expect(rectCasilla.width).toBe(44);
		expect(rectCasilla.height).toBe(44);
	});

	it('dibuja 26 por 26 centrado con los tokens de los tres temas', () => {
		montar(SeleccionDeDecoraciones, {
			decoraciones,
			marcadas: [],
			moneda,
			onCambiar: vi.fn()
		});
		montar(GrupoDeOpciones, {
			leyenda: 'Elige una opción',
			nombre: 'prueba',
			opciones: [{ valor: 'larga', etiqueta: nombreLargo }],
			valor: ''
		});
		const casilla = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
		const opcion = document.querySelector('input[type="radio"]') as HTMLInputElement;

		const fondos: string[] = [];
		for (const tema of ['claro', 'oscuro', 'contraste']) {
			document.documentElement.setAttribute('data-tema', tema);
			fondos.push(colorDeToken('--color-surface'));
			const borde = colorDeToken('--color-borde-fuerte');
			for (const nodo of [casilla, opcion]) {
				const dibujo = getComputedStyle(nodo, '::before');
				expect(dibujo.width).toBe('26px');
				expect(dibujo.height).toBe('26px');
				expect(dibujo.borderTopWidth).toBe('2px');
				expect(dibujo.borderTopColor).toBe(borde);
				expect(dibujo.backgroundColor).toBe(colorDeToken('--color-surface'));
				expect(dibujo.placeSelf).toBe('center');
			}
			expect(getComputedStyle(casilla, '::before').borderRadius).toBe('6px');
			expect(getComputedStyle(opcion, '::before').borderRadius).toBe('50%');
		}
		expect(fondos[0]).not.toBe(fondos[1]);
	});

	it('marcada y sin marcar se distinguen por la forma', () => {
		montar(SeleccionDeDecoraciones, {
			decoraciones,
			marcadas: [],
			moneda,
			onCambiar: vi.fn()
		});
		const casilla = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
		const sinMarcar = formaDelDibujo(casilla);
		casilla.checked = true;
		const marcada = formaDelDibujo(casilla);
		expect(marcada).not.toBe(sinMarcar);
		const palomita = getComputedStyle(casilla, '::after');
		expect(palomita.content).toBe('""');
		expect(palomita.borderBottomWidth).toBe('3px');
		expect(palomita.borderRightWidth).toBe('3px');
		expect(palomita.borderTopWidth).toBe('0px');
		expect(palomita.transform).not.toBe('none');

		montar(GrupoDeOpciones, {
			leyenda: 'Elige una opción',
			nombre: 'prueba',
			opciones: [
				{ valor: 'una', etiqueta: nombreLargo },
				{ valor: 'otra', etiqueta: 'Otra opción' }
			],
			valor: 'una'
		});
		const [opcionMarcada, opcionSinMarcar] = [
			...document.querySelectorAll('input[type="radio"]')
		] as HTMLInputElement[];
		expect(formaDelDibujo(opcionMarcada)).not.toBe(formaDelDibujo(opcionSinMarcar));
		expect(getComputedStyle(opcionMarcada, '::before').borderTopWidth).toBe('8px');
		expect(getComputedStyle(opcionSinMarcar, '::before').borderTopWidth).toBe('2px');
	});
});
