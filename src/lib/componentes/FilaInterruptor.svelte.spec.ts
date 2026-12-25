import '../../app.css';
import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { M } from '$lib/mensajes/ui';
import FilaInterruptor from './FilaInterruptor.svelte';

describe('FilaInterruptor', () => {
	it('es un interruptor con el nombre exacto sin el estado', async () => {
		render(FilaInterruptor, {
			nombre: M.ajustes.miga.sonidos,
			activado: true,
			alCambiar: vi.fn()
		});

		const boton = page.getByRole('switch', { name: 'Sonidos de Miga', exact: true });
		await expect.element(boton).toBeInTheDocument();
		expect(page.getByText('Activado').element().getAttribute('aria-hidden')).toBe('true');
	});

	it('aria-checked sigue a activado', async () => {
		const vista = render(FilaInterruptor, {
			nombre: M.ajustes.miga.sonidos,
			activado: true,
			alCambiar: vi.fn()
		});

		const boton = page.getByRole('switch', { name: 'Sonidos de Miga', exact: true });
		expect(boton.element().getAttribute('aria-checked')).toBe('true');
		await vista.rerender({
			nombre: M.ajustes.miga.sonidos,
			activado: false,
			alCambiar: vi.fn()
		});
		expect(boton.element().getAttribute('aria-checked')).toBe('false');
		expect(page.getByText('Desactivado').element().getAttribute('aria-hidden')).toBe('true');
	});

	it('al tocarlo llama a alCambiar con el valor contrario', async () => {
		const activado = vi.fn();
		const desactivado = vi.fn();
		render(FilaInterruptor, {
			nombre: M.ajustes.miga.sonidos,
			activado: true,
			alCambiar: activado
		});

		await page.getByRole('switch', { name: 'Sonidos de Miga', exact: true }).click();
		expect(activado).toHaveBeenCalledExactlyOnceWith(false);
		render(FilaInterruptor, {
			nombre: M.ajustes.miga.anunciarGestos,
			activado: false,
			alCambiar: desactivado
		});

		await page.getByRole('switch', { name: 'Anunciar sus gestos', exact: true }).click();
		expect(desactivado).toHaveBeenCalledExactlyOnceWith(true);
	});

	it('con detalle lo pone en la descripción accesible, fuera del nombre', async () => {
		const textoDetalle = M.recordatorios.entregasDetalle('ambos', '09:00');
		render(FilaInterruptor, {
			nombre: M.recordatorios.entregasTitulo,
			activado: false,
			alCambiar: vi.fn(),
			detalle: textoDetalle
		});

		const boton = page.getByRole('switch', {
			name: M.recordatorios.entregasTitulo,
			exact: true
		});
		await expect.element(boton).toHaveAccessibleName(M.recordatorios.entregasTitulo);
		await expect.element(boton).toHaveAccessibleDescription(textoDetalle);
		const id = boton.element().getAttribute('aria-describedby');
		expect(id).not.toBeNull();
		const detalle = document.getElementById(id as string);
		expect(detalle?.textContent).toBe(textoDetalle);
		expect(detalle?.getAttribute('aria-hidden')).toBe('true');
		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-text-secondary)';
		document.body.appendChild(sonda);
		expect(getComputedStyle(detalle as HTMLElement).color).toBe(getComputedStyle(sonda).color);
		sonda.remove();
		expect(boton.element().contains(detalle)).toBe(true);
	});

	it('sin detalle no lleva aria-describedby', () => {
		render(FilaInterruptor, {
			nombre: M.ajustes.miga.sonidos,
			activado: true,
			alCambiar: vi.fn()
		});

		const boton = page.getByRole('switch', { name: 'Sonidos de Miga', exact: true });
		expect(boton.element().getAttribute('aria-describedby')).toBeNull();
	});

	it('ocupa el ancho y mide al menos 44 píxeles de alto', async () => {
		render(FilaInterruptor, {
			nombre: M.ajustes.miga.sonidos,
			activado: true,
			alCambiar: vi.fn()
		});

		const boton = page
			.getByRole('switch', { name: 'Sonidos de Miga', exact: true })
			.element() as HTMLElement;
		const rect = boton.getBoundingClientRect();
		expect(rect.width).toBeGreaterThanOrEqual(300);
		expect(rect.height).toBeGreaterThanOrEqual(44);
		expect(getComputedStyle(boton).borderTopWidth).toBe('0px');
		expect(getComputedStyle(boton).backgroundColor).toBe('rgba(0, 0, 0, 0)');
		await userEvent.tab();
		expect(boton.matches(':focus-visible')).toBe(true);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FilaInterruptor, {
			nombre: M.ajustes.miga.sonidos,
			activado: true,
			alCambiar: vi.fn()
		});

		expect((await axe.run(document.querySelector('button') as HTMLElement)).violations).toEqual([]);
	});

	it('con la letra normal a 400 px el nombre y el interruptor comparten renglón', () => {
		const vista = render(FilaInterruptor, {
			nombre: M.ajustes.miga.sonidos,
			activado: true,
			alCambiar: vi.fn()
		});
		vista.container.style.width = '400px';

		const nombre = vista.container.querySelector('.nombre') as HTMLElement;
		const interruptor = vista.container.querySelector('.pista') as HTMLElement;
		expect(interruptor.getBoundingClientRect().top).toBeLessThan(
			nombre.getBoundingClientRect().bottom
		);
	});
});
