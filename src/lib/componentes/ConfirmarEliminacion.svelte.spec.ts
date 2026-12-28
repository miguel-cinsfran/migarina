import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { esperar } from '$lib/pruebas/esperar';
import ConfirmarEliminacion from './ConfirmarEliminacion.svelte';

afterEach(() => {
	document.documentElement.removeAttribute('data-tema');
});

const pregunta =
	'¿Borrar Galletas? Se borran también sus ingredientes y gastos. Tu lista de ingredientes no cambia.';

function propiedades(extra: Record<string, unknown> = {}) {
	return {
		etiqueta: 'Borrar receta',
		pregunta,
		onEliminar: () => undefined,
		...extra
	};
}

describe('ConfirmarEliminacion', () => {
	it('lleva el foco a la pregunta al pedir eliminar', async () => {
		render(ConfirmarEliminacion, propiedades());
		await page.getByRole('button', { name: 'Borrar receta' }).click();
		const texto = page.getByText('¿Borrar Galletas?', { exact: false });
		await expect.element(texto).toBeInTheDocument();
		expect(document.activeElement).toBe(texto.element());
		await expect.element(page.getByRole('button', { name: 'Sí, borrar' })).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
	});

	it('cancelar vuelve al inicio sin llamar a onEliminar', async () => {
		const alEliminar = vi.fn();
		render(ConfirmarEliminacion, propiedades({ onEliminar: alEliminar }));
		await page.getByRole('button', { name: 'Borrar receta' }).click();
		await page.getByRole('button', { name: 'Cancelar' }).click();
		await expect.element(page.getByRole('button', { name: 'Borrar receta' })).toBeInTheDocument();
		expect(document.activeElement).toBe(
			page.getByRole('button', { name: 'Borrar receta' }).element()
		);
		expect(alEliminar).not.toHaveBeenCalled();
	});

	it('confirmar llama una sola vez aunque se pulse dos veces seguidas', async () => {
		let llamadas = 0;
		render(
			ConfirmarEliminacion,
			propiedades({
				onEliminar: () => {
					llamadas += 1;
				}
			})
		);
		await page.getByRole('button', { name: 'Borrar receta' }).click();
		const confirmar = page.getByRole('button', { name: 'Sí, borrar' });
		(confirmar.element() as HTMLElement).click();
		(confirmar.element() as HTMLElement).click();
		await expect.element(confirmar).toBeDisabled();
		expect(llamadas).toBe(1);
	});

	it('no tiene violaciones de accesibilidad en los dos estados', async () => {
		render(ConfirmarEliminacion, propiedades());
		expect((await axe.run(document.body)).violations).toEqual([]);
		await page.getByRole('button', { name: 'Borrar receta' }).click();
		await expect.element(page.getByRole('button', { name: 'Sí, borrar' })).toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('con verificar que devuelve texto muestra el aviso con el foco y no llama a onEliminar', async () => {
		const alEliminar = vi.fn();
		const aviso = 'Harina no se puede borrar porque lo usan estas recetas: Galletas.';
		render(
			ConfirmarEliminacion,
			propiedades({ onEliminar: alEliminar, verificar: async () => aviso })
		);
		await page.getByRole('button', { name: 'Borrar receta' }).click();
		const texto = page.getByText('Harina no se puede borrar', { exact: false });
		await expect.element(texto).toBeInTheDocument();
		expect(document.activeElement).toBe(texto.element());
		await expect.element(page.getByRole('button', { name: 'Borrar receta' })).toBeInTheDocument();
		expect(page.getByRole('button', { name: 'Sí, borrar' }).elements()).toHaveLength(0);
		expect(alEliminar).not.toHaveBeenCalled();
	});

	it('con verificar que devuelve null aparece la pregunta como siempre', async () => {
		render(ConfirmarEliminacion, propiedades({ verificar: async () => null }));
		await page.getByRole('button', { name: 'Borrar receta' }).click();
		const texto = page.getByText('¿Borrar Galletas?', { exact: false });
		await expect.element(texto).toBeInTheDocument();
		expect(document.activeElement).toBe(texto.element());
		await expect.element(page.getByRole('button', { name: 'Sí, borrar' })).toBeInTheDocument();
	});

	it('sin etiqueta accesible el botón se nombra por su texto', async () => {
		render(ConfirmarEliminacion, propiedades());
		const boton = page.getByRole('button', { name: 'Borrar receta' });
		await expect.element(boton).toBeInTheDocument();
		expect(boton.element()).not.toHaveAttribute('aria-label');
	});

	it('con etiqueta accesible el botón usa ese nombre en vez del texto', async () => {
		render(
			ConfirmarEliminacion,
			propiedades({
				etiquetaAccesible: 'Borrar la compra del 27 de septiembre de 2026, 10 unidades a $15.00'
			})
		);
		const boton = page.getByRole('button', {
			name: 'Borrar la compra del 27 de septiembre de 2026, 10 unidades a $15.00'
		});
		await expect.element(boton).toBeInTheDocument();
		expect(boton.element()).toHaveTextContent('Borrar receta');
	});

	it('pone Cancelar antes que Sí, eliminar en el DOM', async () => {
		render(ConfirmarEliminacion, propiedades());
		await page.getByRole('button', { name: 'Borrar receta' }).click();
		await expect.element(page.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
		const orden = [...document.querySelectorAll('button')].map((boton) =>
			boton.textContent?.trim()
		);
		const cancelar = orden.findIndex((texto) => texto === 'Cancelar');
		const confirmar = orden.findIndex((texto) => texto?.includes('Sí, borrar'));
		expect(cancelar).toBeGreaterThanOrEqual(0);
		expect(confirmar).toBeGreaterThanOrEqual(0);
		expect(cancelar).toBeLessThan(confirmar);
	});

	it('con la pregunta abierta el volveratras cancela y lo marca como atendido', async () => {
		const alEliminar = vi.fn();
		render(ConfirmarEliminacion, propiedades({ onEliminar: alEliminar }));
		await page.getByRole('button', { name: 'Borrar receta' }).click();
		await expect.element(page.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(true);
		await expect.element(page.getByRole('button', { name: 'Borrar receta' })).toBeInTheDocument();
		expect(document.activeElement).toBe(
			page.getByRole('button', { name: 'Borrar receta' }).element()
		);
		expect(alEliminar).not.toHaveBeenCalled();
	});

	it('con la pregunta cerrada el volveratras no se cancela', async () => {
		render(ConfirmarEliminacion, propiedades());
		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(false);
		await expect.element(page.getByRole('button', { name: 'Borrar receta' })).toBeInTheDocument();
	});

	it('abierta permite abrir la pregunta desde fuera', async () => {
		render(ConfirmarEliminacion, propiedades({ abierta: true }));
		await expect.element(page.getByText('¿Borrar Galletas?', { exact: false })).toBeInTheDocument();
		await page.getByRole('button', { name: 'Cancelar' }).click();
		await expect.element(page.getByRole('button', { name: 'Borrar receta' })).toBeInTheDocument();
	});

	it('abre la eliminación con el estilo de peligro y confirma con el peligro lleno', async () => {
		render(ConfirmarEliminacion, propiedades());
		const abrir = page.getByRole('button', { name: 'Borrar receta' }).element() as HTMLElement;
		expect(abrir.classList.contains('boton-peligro')).toBe(true);
		expect(abrir.classList.contains('boton-secundario')).toBe(false);
		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-error)';
		document.body.appendChild(sonda);
		expect(getComputedStyle(abrir).color).toBe(getComputedStyle(sonda).color);
		expect(getComputedStyle(abrir).borderTopColor).toBe(getComputedStyle(sonda).color);
		sonda.remove();

		await page.getByRole('button', { name: 'Borrar receta' }).click();
		const confirmar = page.getByRole('button', { name: 'Sí, borrar' }).element() as HTMLElement;
		expect(confirmar.classList.contains('boton-principal')).toBe(false);
		expect(confirmar.classList.contains('boton-peligro-lleno')).toBe(true);
		const sondaError = document.createElement('span');
		sondaError.style.color = 'var(--color-error)';
		const sondaSobre = document.createElement('span');
		sondaSobre.style.color = 'var(--color-sobre-accion)';
		document.body.append(sondaError, sondaSobre);
		for (const tema of ['claro', 'oscuro', 'contraste']) {
			document.documentElement.setAttribute('data-tema', tema);
			await esperar(() =>
				expect(getComputedStyle(confirmar).backgroundColor).toBe(getComputedStyle(sondaError).color)
			);
			await esperar(() =>
				expect(getComputedStyle(confirmar).color).toBe(getComputedStyle(sondaSobre).color)
			);
			if (tema !== 'contraste') {
				expect(getComputedStyle(confirmar).borderTopColor).toBe(getComputedStyle(sondaError).color);
			}
		}
		sondaError.remove();
		sondaSobre.remove();
	});
});
