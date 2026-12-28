import './app.css';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import CantidadAPreparar from '$lib/componentes/CantidadAPreparar.svelte';

const raiz = document.documentElement;

afterEach(() => raiz.removeAttribute('data-tema'));

describe('listas desplegables', () => {
	it.each(['claro', 'oscuro', 'contraste'])(
		'en el tema %s la flecha es la propia, del color de accent y separada del borde',
		async (tema) => {
			raiz.setAttribute('data-tema', tema);
			const vista = render(CantidadAPreparar, { tandas: 1, alCambiar: () => {} });
			const lista = vista.container.querySelector('select') as HTMLElement;
			const estilo = getComputedStyle(lista);
			const acento = getComputedStyle(raiz).getPropertyValue('--color-accent').trim();

			expect(estilo.appearance).toBe('none');
			expect(estilo.backgroundImage).toContain(`fill='%23${acento.slice(1)}'`);
			expect(estilo.backgroundRepeat).toBe('no-repeat');
			expect(estilo.backgroundPositionX).toBe('calc(100% - 14px)');
			expect(estilo.paddingRight).toBe('40px');
			await vista.unmount();
		}
	);
});
