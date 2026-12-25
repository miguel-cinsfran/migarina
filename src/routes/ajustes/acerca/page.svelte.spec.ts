import '../../../app.css';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { reiniciarVolver } from '$lib/navegacion/atras-pantalla';
import { consumirMarcaVolver } from '$lib/navegacion/transicion';
import { M } from '$lib/mensajes/ui';
import { VERSION } from '$lib/version';
import { version } from '../../../../package.json';
import Pagina from './+page.svelte';

const sinRegion = { rules: { region: { enabled: false } } };
const vistas: ReturnType<typeof render>[] = [];

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	reiniciarVolver();
	consumirMarcaVolver();
});

describe('pantalla Acerca de', () => {
	it('muestra los cuatro párrafos, la versión de package.json y el título enfocable', async () => {
		vistas.push(render(Pagina));

		await expect
			.element(page.getByRole('heading', { level: 1, name: M.ajustes.acerca.titulo }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: M.comun.volverA(M.barra.nombres.ajustes) }))
			.toBeInTheDocument();
		expect(page.getByRole('heading', { level: 1 }).element().getAttribute('tabindex')).toBe('-1');
		expect(VERSION).toBe(version);
		expect([...document.querySelectorAll('p')].map((parrafo) => parrafo.textContent)).toEqual([
			`Versión ${version}`,
			M.ajustes.acerca.hechaPor,
			M.ajustes.acerca.datos,
			M.ajustes.acerca.creditos
		]);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		vistas.push(render(Pagina));
		await expect
			.element(page.getByRole('heading', { level: 1, name: 'Acerca de' }))
			.toBeInTheDocument();
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});
});
