import '../../app.css';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import Blonda from './Blonda.svelte';

afterEach(() => {
	document.documentElement.removeAttribute('data-tema');
});

describe('Blonda.svelte', () => {
	it('mide 96 por 96 y dibuja la blonda con 50 círculos', () => {
		render(Blonda, { dibujo: 'galleta' });

		const blonda = document.querySelector('.blonda') as HTMLElement;
		const rect = blonda.getBoundingClientRect();
		const svg = blonda.querySelector('svg:not([data-gesto])') as SVGSVGElement;
		const circulos = [...svg.querySelectorAll('circle')];

		expect(rect.width).toBe(96);
		expect(rect.height).toBe(96);
		expect(svg.getAttribute('viewBox')).toBe('-37 -37 74 74');
		expect(svg.getAttribute('width')).toBe('96');
		expect(svg.getAttribute('height')).toBe('96');
		expect(svg.getAttribute('aria-hidden')).toBe('true');
		expect(svg.getAttribute('focusable')).toBe('false');
		expect(circulos).toHaveLength(50);
		expect(circulos[0].getAttribute('r')).toBe('30');
		expect(circulos[0].getAttribute('fill')).toBe('var(--color-accent)');
		expect(circulos.slice(1, 17).every((circulo) => circulo.getAttribute('r') === '6.4')).toBe(
			true
		);
		expect(circulos.slice(17, 33).every((circulo) => circulo.getAttribute('r') === '2')).toBe(true);
		expect(circulos.slice(33, 49).every((circulo) => circulo.getAttribute('r') === '1.2')).toBe(
			true
		);
		expect(circulos[49].getAttribute('r')).toBe('21');
		expect(circulos[49].getAttribute('fill')).toBe('var(--color-surface-raised)');
		for (const circulo of circulos.slice(1, 17)) {
			expect(circulo.getAttribute('cx')).toMatch(/^-?\d+\.\d{2}$/);
			expect(circulo.getAttribute('cy')).toMatch(/^-?\d+\.\d{2}$/);
			const x = Number(circulo.getAttribute('cx'));
			const y = Number(circulo.getAttribute('cy'));
			expect(Math.hypot(x, y)).toBeCloseTo(30, 1);
		}
		for (const circulo of circulos.slice(33, 49)) {
			const x = Number(circulo.getAttribute('cx'));
			const y = Number(circulo.getAttribute('cy'));
			expect(Math.hypot(x, y)).toBeCloseTo(23.8, 1);
		}
	});

	it('pinta la blonda con los tokens de los tres temas', () => {
		render(Blonda, { dibujo: 'galleta' });

		const circulos = [
			...document.querySelectorAll('.blonda svg:not([data-gesto]) circle')
		] as SVGCircleElement[];
		const acento = circulos[0];
		const superficie = circulos[17];
		const elevada = circulos[49];
		const sondaAcento = document.createElement('span');
		const sondaSuperficie = document.createElement('span');
		const sondaElevada = document.createElement('span');
		sondaAcento.style.color = 'var(--color-accent)';
		sondaSuperficie.style.color = 'var(--color-surface)';
		sondaElevada.style.color = 'var(--color-surface-raised)';
		document.body.append(sondaAcento, sondaSuperficie, sondaElevada);

		for (const tema of ['claro', 'oscuro', 'contraste']) {
			document.documentElement.setAttribute('data-tema', tema);
			expect(getComputedStyle(acento).fill).toBe(getComputedStyle(sondaAcento).color);
			expect(getComputedStyle(superficie).fill).toBe(getComputedStyle(sondaSuperficie).color);
			expect(getComputedStyle(elevada).fill).toBe(getComputedStyle(sondaElevada).color);
		}

		sondaAcento.remove();
		sondaSuperficie.remove();
		sondaElevada.remove();
	});

	it('muestra a 40 px el dibujo que llega por la prop, centrado sobre la blonda', () => {
		render(Blonda, { dibujo: 'queso' });

		const blonda = document.querySelector('.blonda') as HTMLElement;
		const dibujo = blonda.querySelector('svg[data-gesto]') as SVGSVGElement;
		const caja = blonda.getBoundingClientRect();
		const centro = dibujo.getBoundingClientRect();

		expect(dibujo.getAttribute('data-gesto')).toBe('queso');
		expect(dibujo.getAttribute('width')).toBe('40px');
		expect(dibujo.getAttribute('height')).toBe('40px');
		expect(centro.left + centro.width / 2).toBeCloseTo(caja.left + caja.width / 2, 0);
		expect(centro.top + centro.height / 2).toBeCloseTo(caja.top + caja.height / 2, 0);
	});

	it('queda oculta al lector, sin foco y sin violaciones de axe', async () => {
		render(Blonda, { dibujo: 'galleta' });

		const blonda = document.querySelector('.blonda') as HTMLElement;
		expect(blonda.getAttribute('aria-hidden')).toBe('true');
		expect(blonda.querySelector('[tabindex], a, button, input, select, textarea')).toBeNull();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('no lleva animación ni sombra', () => {
		render(Blonda, { dibujo: 'galleta' });

		const blonda = document.querySelector('.blonda') as HTMLElement;
		const estilo = getComputedStyle(blonda);
		expect(estilo.animationName).toBe('none');
		expect(estilo.boxShadow).toBe('none');
	});
});
