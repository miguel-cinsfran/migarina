import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { goto } from '$app/navigation';
import { obtenerVolver, reiniciarVolver } from '$lib/navegacion/atras-pantalla';
import { reiniciarRecorrido, registrarPaso } from '$lib/navegacion/recorrido';
import { consumirMarcaVolver } from '$lib/navegacion/transicion';
import { sonido } from '$lib/sonido/sonido';
import BotonVolver from './BotonVolver.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

afterEach(() => {
	reiniciarVolver();
	reiniciarRecorrido();
	consumirMarcaVolver();
	vi.restoreAllMocks();
	vi.clearAllMocks();
});

describe('BotonVolver', () => {
	it('nombra Volver a Recetas y lo muestra como botón', async () => {
		render(BotonVolver, { destino: '/recetas', seccion: 'Recetas' });

		const boton = page.getByRole('button', { name: 'Volver a Recetas' });
		await expect.element(boton).toBeInTheDocument();
		await expect.element(boton).toHaveTextContent('Volver');
	});

	it('es flecha y texto, sin caja ni canto, con 48 píxeles de alto en los tres temas', () => {
		const previo = document.documentElement.getAttribute('data-tema');
		try {
			for (const tema of ['claro', 'oscuro', 'contraste']) {
				document.documentElement.setAttribute('data-tema', tema);
				const vista = render(BotonVolver, { destino: '/recetas', seccion: 'Recetas' });
				const boton = vista.container.querySelector('button') as HTMLElement;
				const estilo = getComputedStyle(boton);
				expect(estilo.borderTopWidth, tema).toBe('0px');
				expect(estilo.boxShadow, tema).toBe('none');
				expect(estilo.backgroundColor, tema).toBe('rgba(0, 0, 0, 0)');
				expect(boton.getBoundingClientRect().height, tema).toBeGreaterThanOrEqual(48);
				vista.unmount();
			}
		} finally {
			if (previo === null) document.documentElement.removeAttribute('data-tema');
			else document.documentElement.setAttribute('data-tema', previo);
		}
	});

	it('con otro destino nombra Volver a Ingredientes', async () => {
		render(BotonVolver, { destino: '/ingredientes', seccion: 'Ingredientes' });

		const boton = page.getByRole('button', { name: 'Volver a Ingredientes' });
		await expect.element(boton).toBeInTheDocument();
	});

	it('al montarse registra su manejador y al desmontarse lo quita', async () => {
		const vista = render(BotonVolver, { destino: '/recetas', seccion: 'Recetas' });
		expect(obtenerVolver()).not.toBeNull();
		await vista.unmount();
		expect(obtenerVolver()).toBeNull();
	});

	it('llamar al registrado navega al destino', async () => {
		render(BotonVolver, { destino: '/recetas', seccion: 'Recetas' });

		obtenerVolver()?.();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/recetas');
	});

	it("con destino '/recetas/abc' el manejador registrado navega a esa ruta", async () => {
		render(BotonVolver, { destino: '/recetas/abc', seccion: 'Galletas' });

		obtenerVolver()?.();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/recetas/abc');
	});

	it('tocar el botón navega al destino', async () => {
		render(BotonVolver, { destino: '/ingredientes', seccion: 'Ingredientes' });

		await page.getByRole('button', { name: 'Volver a Ingredientes' }).click();
		expect(vi.mocked(goto)).toHaveBeenCalledWith('/ingredientes');
	});

	it('al pulsar queda marcada la próxima como volver', async () => {
		render(BotonVolver, { destino: '/recetas', seccion: 'Recetas' });
		expect(consumirMarcaVolver()).toBe(false);

		await page.getByRole('button', { name: 'Volver a Recetas' }).click();

		expect(consumirMarcaVolver()).toBe(true);
	});

	it('al pulsar suena volver', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(BotonVolver, { destino: '/recetas', seccion: 'Recetas' });

		await page.getByRole('button', { name: 'Volver a Recetas' }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('volver');
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(BotonVolver, { destino: '/recetas', seccion: 'Recetas' });

		const boton = document.querySelector('button') as HTMLElement;
		expect((await axe.run(boton)).violations).toEqual([]);
	});

	it('nombra y navega a la parada anterior cuando hay una', async () => {
		registrarPaso('/', '/pedidos/p1', false, 'Inicio');
		render(BotonVolver, { destino: '/pedidos', seccion: 'Pedidos' });

		const boton = page.getByRole('button', { name: 'Volver a Inicio' });
		await expect.element(boton).toBeInTheDocument();
		await boton.click();

		expect(vi.mocked(goto)).toHaveBeenCalledExactlyOnceWith('/');
	});

	it('con destino a una ficha nombra y navega a esa ficha', async () => {
		registrarPaso('/', '/recetas/r1/productos', false, 'Inicio');
		render(BotonVolver, { destino: '/recetas/r1', seccion: 'Galletas' });

		const boton = page.getByRole('button', { name: 'Volver a Galletas' });
		await expect.element(boton).toBeInTheDocument();
		await boton.click();

		expect(vi.mocked(goto)).toHaveBeenCalledExactlyOnceWith('/recetas/r1');
	});
});
