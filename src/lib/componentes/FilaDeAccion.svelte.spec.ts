import '../../app.css';
import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import Etiqueta from './iconos/Etiqueta.svelte';
import FilaDeAccion from './FilaDeAccion.svelte';
import FilaDeLista from './FilaDeLista.svelte';

const sinRegion = { rules: { region: { enabled: false } } };

describe('FilaDeAccion', () => {
	it('con href es un enlace y sin él un botón, con el texto como nombre', async () => {
		const enlace = render(FilaDeAccion, {
			texto: 'Ver cliente',
			icono: Etiqueta,
			href: '/clientes/c1'
		});
		const comoEnlace = page.getByRole('link', { name: 'Ver cliente' });
		await expect.element(comoEnlace).toHaveAttribute('href', '/clientes/c1');
		expect(comoEnlace.element().tagName).toBe('A');
		expect(comoEnlace.element().hasAttribute('aria-label')).toBe(false);
		await enlace.unmount();

		render(FilaDeAccion, { texto: 'Compartir presupuesto', icono: Etiqueta });
		const comoBoton = page.getByRole('button', { name: 'Compartir presupuesto' });
		await expect.element(comoBoton).toBeInTheDocument();
		expect(comoBoton.element().tagName).toBe('BUTTON');
		expect(comoBoton.element().hasAttribute('aria-label')).toBe(false);
	});

	it('la flecha aparece solo con abre', () => {
		const conFlecha = render(FilaDeAccion, {
			texto: 'Ver cliente',
			icono: Etiqueta,
			href: '/clientes/c1',
			abre: true
		});
		expect(conFlecha.container.querySelector('svg[data-gesto="chevron-derecha"]')).not.toBeNull();
		conFlecha.unmount();

		const sinFlecha = render(FilaDeAccion, {
			texto: 'Compartir presupuesto',
			icono: Etiqueta
		});
		expect(sinFlecha.container.querySelector('svg[data-gesto="chevron-derecha"]')).toBeNull();
		sinFlecha.unmount();
	});

	it('mide 56 px o más', () => {
		const vista = render(FilaDeAccion, { texto: 'Repetir pedido', icono: Etiqueta });
		const boton = page.getByRole('button', { name: 'Repetir pedido' }).element();
		expect(boton.getBoundingClientRect().height).toBeGreaterThanOrEqual(56);
		vista.unmount();
	});

	it('el ícono es aria-hidden y va a la izquierda del texto', () => {
		const vista = render(FilaDeAccion, { texto: 'Llamar', icono: Etiqueta });
		const boton = page.getByRole('button', { name: 'Llamar' }).element();
		const icono = boton.querySelector('svg[data-gesto="etiqueta"]') as SVGElement;
		const texto = boton.querySelector('.titulo') as HTMLElement;
		expect(icono).not.toBeNull();
		expect(icono.getAttribute('aria-hidden')).toBe('true');
		const separacion = texto.getBoundingClientRect().left - icono.getBoundingClientRect().right;
		const letra = parseFloat(getComputedStyle(boton).fontSize);
		expect(separacion).toBeCloseTo(12 + letra * 0.125, 0);
		vista.unmount();
	});

	it('con ícono el texto empieza donde el de FilaDeLista con dibujo', () => {
		const bloque = document.createElement('ul');
		bloque.className = 'bloque';
		bloque.style.width = '320px';
		document.body.appendChild(bloque);
		try {
			render(FilaDeAccion, { texto: 'Llamar', icono: Etiqueta }, { baseElement: bloque });
			render(
				FilaDeLista,
				{ texto: 'Galletas', dibujo: 'galleta', destino: '/recetas/galletas' },
				{ baseElement: bloque }
			);
			const textoAccion = bloque.querySelector('.titulo')!.getBoundingClientRect().left;
			const textoLista = bloque.querySelector('.principal')!.getBoundingClientRect().left;
			expect(Math.abs(textoAccion - textoLista)).toBeLessThan(1);
		} finally {
			bloque.remove();
		}
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const vista = render(FilaDeAccion, {
			texto: 'Editar datos del pedido',
			icono: Etiqueta,
			href: '/pedidos/p1/editar',
			abre: true
		});
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
		vista.unmount();
	});

	it('con ocupado no llama a onclick', () => {
		const alPulsar = vi.fn();
		const vista = render(FilaDeAccion, {
			texto: 'Repetir pedido',
			icono: Etiqueta,
			ocupado: true,
			onclick: alPulsar
		});
		const boton = page
			.getByRole('button', { name: 'Repetir pedido' })
			.element() as HTMLButtonElement;
		expect(boton.disabled).toBe(true);
		boton.click();
		expect(alPulsar).not.toHaveBeenCalled();
		vista.unmount();
	});
});
