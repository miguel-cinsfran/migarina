import '../../app.css';
import axe from 'axe-core';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { M } from '$lib/mensajes/ui';
import PermisoDeInstalar from './PermisoDeInstalar.svelte';

describe('PermisoDeInstalar', () => {
	it('muestra el título enfocable, el detalle y el botón que pide el permiso', async () => {
		const alAbrir = vi.fn();
		const vista = render(PermisoDeInstalar, { alAbrir });

		const titulo = page.getByRole('heading', {
			level: 3,
			name: M.actualizaciones.permisoTitulo
		});
		await expect.element(titulo).toBeInTheDocument();
		expect(titulo.element().getAttribute('tabindex')).toBe('-1');
		await expect.element(page.getByText(M.actualizaciones.permisoDetalle)).toBeInTheDocument();
		const boton = page.getByRole('button', { name: M.actualizaciones.botonPermiso });
		await expect.element(boton).toBeEnabled();
		await boton.click();
		expect(alAbrir).toHaveBeenCalledOnce();
		expect((await axe.run(vista.container)).violations).toEqual([]);
	});
});
