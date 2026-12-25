import '../../app.css';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import BordeDeMantel from './BordeDeMantel.svelte';

afterEach(() => {
	document.documentElement.removeAttribute('data-tema');
});

describe('BordeDeMantel.svelte', () => {
	it('ocupa todo el ancho y mide 14 píxeles de alto, sin animación ni sombra', () => {
		render(BordeDeMantel);

		const svg = document.querySelector('svg') as SVGSVGElement;
		const rect = svg.getBoundingClientRect();
		const estilo = getComputedStyle(svg);

		expect(rect.width).toBe(window.innerWidth);
		expect(rect.height).toBe(14);
		expect(estilo.position).toBe('absolute');
		expect(estilo.pointerEvents).toBe('none');
		expect(estilo.boxShadow).toBe('none');
		expect(estilo.animationName).toBe('none');
		expect(svg.getAnimations()).toEqual([]);
	});

	it('repite cada 20 píxeles el festón con sus agujeros', () => {
		render(BordeDeMantel);

		const svg = document.querySelector('svg') as SVGSVGElement;
		const patron = svg.querySelector('pattern') as SVGPatternElement;
		const trazo = patron.querySelector('path') as SVGPathElement;
		const agujeros = [...patron.querySelectorAll('circle')];
		const relleno = svg.querySelector('rect') as SVGRectElement;

		expect(patron.getAttribute('width')).toBe('20');
		expect(patron.getAttribute('height')).toBe('14');
		expect(patron.getAttribute('patternUnits')).toBe('userSpaceOnUse');
		expect(trazo.getAttribute('d')).toBe('M0 0H20V3A10 10 0 0 1 0 3Z');
		expect(
			agujeros.map((circulo) => [
				circulo.getAttribute('cx'),
				circulo.getAttribute('cy'),
				circulo.getAttribute('r')
			])
		).toEqual([
			['10', '5.5', '2'],
			['0', '3.5', '1.3'],
			['20', '3.5', '1.3']
		]);
		expect(relleno.getAttribute('width')).toBe('100%');
		expect(relleno.getAttribute('height')).toBe('14');
		expect(relleno.getAttribute('fill')).toBe(`url(#${patron.id})`);
	});

	it('usa los tokens de tema para el tejido y los agujeros', () => {
		render(BordeDeMantel);

		const tejido = document.querySelector('pattern path') as SVGPathElement;
		const agujero = document.querySelector('pattern circle') as SVGCircleElement;
		const sondaAccento = document.createElement('span');
		const sondaSuperficie = document.createElement('span');
		sondaAccento.style.color = 'var(--color-accent)';
		sondaSuperficie.style.color = 'var(--color-surface)';
		document.body.append(sondaAccento, sondaSuperficie);

		expect(getComputedStyle(tejido).fill).toBe(getComputedStyle(sondaAccento).color);
		expect(getComputedStyle(agujero).fill).toBe(getComputedStyle(sondaSuperficie).color);

		document.documentElement.setAttribute('data-tema', 'oscuro');
		expect(getComputedStyle(tejido).fill).toBe(getComputedStyle(sondaAccento).color);
		expect(getComputedStyle(agujero).fill).toBe(getComputedStyle(sondaSuperficie).color);

		sondaAccento.remove();
		sondaSuperficie.remove();
	});

	it('da al patrón un id único en la página', () => {
		render(BordeDeMantel);

		const id = document.querySelector('pattern')?.id;
		expect(id).toBeTruthy();
		expect(document.querySelectorAll(`#${id}`)).toHaveLength(1);
	});

	it('queda oculto al lector, no recibe foco y no da violaciones de axe', async () => {
		render(BordeDeMantel);

		const svg = document.querySelector('svg') as SVGSVGElement;
		expect(svg.getAttribute('aria-hidden')).toBe('true');
		expect(svg.querySelector('[tabindex]')).toBeNull();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});
