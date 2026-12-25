import '../../app.css';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { iniciarToques } from './toque';

let contenedor: HTMLElement;
let soltar: (() => void) | undefined;
let movimiento: string | null;

beforeEach(() => {
	movimiento = document.documentElement.getAttribute('data-movimiento');
	document.documentElement.setAttribute('data-movimiento', 'activo');
	contenedor = document.createElement('div');
	document.body.appendChild(contenedor);
});

afterEach(() => {
	soltar?.();
	soltar = undefined;
	contenedor.remove();
	if (movimiento === null) document.documentElement.removeAttribute('data-movimiento');
	else document.documentElement.setAttribute('data-movimiento', movimiento);
});

describe('iniciarToques', () => {
	it('un click sin pointerdown marca el botón y lo suelta a los 320 milisegundos', async () => {
		const boton = document.createElement('button');
		boton.className = 'boton-principal';
		contenedor.appendChild(boton);
		soltar = iniciarToques(document.documentElement);

		const evento = new MouseEvent('click', { bubbles: true, cancelable: true });
		boton.dispatchEvent(evento);

		expect(evento.defaultPrevented).toBe(false);
		expect(boton.hasAttribute('data-tocado')).toBe(true);
		await new Promise((resolver) => setTimeout(resolver, 350));
		expect(boton.hasAttribute('data-tocado')).toBe(false);
	});

	it('un click sobre el svg marca su botón y uno fuera de todo control no marca nada', async () => {
		const boton = document.createElement('button');
		const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		boton.appendChild(svg);
		const enlace = document.createElement('a');
		const resumen = document.createElement('summary');
		const fuera = document.createElement('div');
		contenedor.append(boton, enlace, resumen, fuera);
		soltar = iniciarToques(document.documentElement);

		svg.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		expect(boton.hasAttribute('data-tocado')).toBe(true);
		await new Promise((resolver) => setTimeout(resolver, 350));

		enlace.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		expect(enlace.hasAttribute('data-tocado')).toBe(true);
		await new Promise((resolver) => setTimeout(resolver, 350));

		resumen.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		expect(resumen.hasAttribute('data-tocado')).toBe(true);
		await new Promise((resolver) => setTimeout(resolver, 350));

		fuera.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		expect(document.querySelectorAll('[data-tocado]')).toHaveLength(0);
	});

	it('soltar el módulo deja de marcar', () => {
		const boton = document.createElement('button');
		contenedor.appendChild(boton);
		const dejarDeMarcar = iniciarToques(document.documentElement);
		dejarDeMarcar();
		boton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		expect(boton.hasAttribute('data-tocado')).toBe(false);
	});

	it('el botón mide lo mismo antes, durante y después de hundirse', async () => {
		const boton = document.createElement('button');
		boton.className = 'boton-principal';
		boton.textContent = 'Guardar';
		boton.style.transition = 'none';
		contenedor.appendChild(boton);
		soltar = iniciarToques(document.documentElement);

		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-canto)';
		document.body.appendChild(sonda);
		const canto = `${getComputedStyle(sonda).color} 0px 3px 0px 0px`;
		sonda.remove();

		const antes = boton.getBoundingClientRect();
		expect(getComputedStyle(boton).boxShadow).toBe(canto);

		boton.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		const durante = boton.getBoundingClientRect();
		expect(durante.width).toBe(antes.width);
		expect(durante.height).toBe(antes.height);
		expect(getComputedStyle(boton).transform).toBe('matrix(1, 0, 0, 1, 0, 3)');
		expect(getComputedStyle(boton).boxShadow).toBe(
			canto.replace('0px 3px 0px 0px', '0px 0px 0px 0px')
		);

		await new Promise((resolver) => setTimeout(resolver, 350));
		const despues = boton.getBoundingClientRect();
		expect(despues.width).toBe(antes.width);
		expect(despues.height).toBe(antes.height);
		expect(getComputedStyle(boton).boxShadow).toBe(canto);
	});

	it('un click sin pointerdown achica las filas y los botones sin canto como con :active', () => {
		const fila = document.createElement('button');
		fila.className = 'fila';
		fila.style.transition = 'none';
		const comun = document.createElement('button');
		comun.style.transition = 'none';
		contenedor.append(fila, comun);
		soltar = iniciarToques(document.documentElement);

		fila.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		comun.dispatchEvent(new MouseEvent('click', { bubbles: true }));
		expect(fila.hasAttribute('data-tocado')).toBe(true);
		expect(getComputedStyle(fila).transform).toBe('matrix(0.99, 0, 0, 0.99, 0, 0)');
		expect(getComputedStyle(comun).transform).toBe('matrix(0.98, 0, 0, 0.98, 0, 0)');
	});
});
