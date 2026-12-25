import '../../app.css';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { DURACION_FESTEJO_MS, estaFestejando, festejar } from '$lib/miga/festejo.svelte';
import { sonido } from '$lib/sonido/sonido';
import FestejoDeMiga from './FestejoDeMiga.svelte';

let main: HTMLElement;

beforeEach(() => {
	vi.useFakeTimers();
	localStorage.clear();
	vi.spyOn(sonido, 'reproducir').mockImplementation(() => undefined);
	main = document.createElement('main');
	document.body.append(main);
});

afterEach(() => {
	if (vi.isFakeTimers()) {
		vi.advanceTimersByTime(DURACION_FESTEJO_MS);
		vi.clearAllTimers();
	}
	vi.useRealTimers();
	vi.restoreAllMocks();
	localStorage.clear();
	document.body.innerHTML = '';
	document.documentElement.removeAttribute('data-movimiento');
});

describe('FestejoDeMiga', () => {
	it('no muestra nada sin festejo', async () => {
		await render(FestejoDeMiga, { target: main });

		expect(main.querySelector('.festejo')).toBeNull();
		expect(main.querySelector('svg.gata')).toBeNull();
	});

	it('muestra a Miga saltando en una capa oculta al lector y sin toques', async () => {
		festejar();
		await render(FestejoDeMiga, { target: main });

		const capa = main.querySelector<HTMLElement>('.festejo');
		expect(capa?.getAttribute('aria-hidden')).toBe('true');
		expect(getComputedStyle(capa!).pointerEvents).toBe('none');
		const dibujo = capa?.querySelector('svg.gata');
		expect(dibujo?.classList.contains('gesto-saltar')).toBe(true);
		expect(dibujo?.getAttribute('style')).toContain('--tamano-gata: 8rem');
	});

	it('muestra a la gata dentro de un medallón circular con fondo', async () => {
		festejar();
		await render(FestejoDeMiga, { target: main });

		const medallon = main.querySelector<HTMLElement>('.festejo .medallon');
		expect(medallon?.querySelector('svg.gata')).not.toBeNull();
		const estilo = getComputedStyle(medallon!);
		expect(estilo.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
		expect(estilo.borderRadius).toBe('50%');
	});

	it('pone quieta a la gata solo con Movimiento de Miga en quieta', async () => {
		localStorage.setItem('miga-movimiento', 'quieta');
		festejar();
		await render(FestejoDeMiga, { target: main });
		expect(main.querySelector('svg.gata')?.classList.contains('quieta')).toBe(true);

		vi.advanceTimersByTime(DURACION_FESTEJO_MS);
		localStorage.removeItem('miga-movimiento');
		const otro = document.createElement('main');
		document.body.append(otro);
		festejar();
		await render(FestejoDeMiga, { target: otro });
		expect(otro.querySelector('svg.gata')?.classList.contains('quieta')).toBe(false);
	});

	it('no se muestra con movimiento quieto', async () => {
		document.documentElement.setAttribute('data-movimiento', 'quieto');
		festejar();
		await render(FestejoDeMiga, { target: main });

		const capa = main.querySelector<HTMLElement>('.festejo');
		expect(capa).not.toBeNull();
		expect(getComputedStyle(capa!).display).toBe('none');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		vi.useRealTimers();
		festejar();
		await render(FestejoDeMiga, { target: main });

		expect((await axe.run(document.body)).violations).toEqual([]);
		await vi.waitFor(() => expect(estaFestejando()).toBe(false), {
			timeout: DURACION_FESTEJO_MS + 1000
		});
	});
});
