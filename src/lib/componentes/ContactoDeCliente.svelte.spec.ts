import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';

const esNativo = vi.hoisted(() => ({ valor: false }));
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => esNativo.valor } }));

import ContactoDeCliente from './ContactoDeCliente.svelte';

const sinRegion = { rules: { region: { enabled: false } } };

afterEach(() => {
	esNativo.valor = false;
});

describe('ContactoDeCliente', () => {
	it('muestra Llamar y WhatsApp con el número internacional y el texto codificado', async () => {
		const texto = 'Pedido de María José\n¿Cómo pagas? Sí & No, 50%.';
		render(ContactoDeCliente, {
			telefono: '55 0000 0001',
			pais: 'MX',
			texto,
			etiquetaWhatsApp: 'Mandar por WhatsApp'
		});

		const llamar = page.getByRole('link', { name: 'Llamar' });
		await expect.element(llamar).toHaveAttribute('href', 'tel:+525500000001');
		expect(llamar.element().classList.contains('fila')).toBe(true);
		expect(llamar.element().classList.contains('boton-secundario')).toBe(false);
		const whatsapp = page.getByRole('link', { name: 'Mandar por WhatsApp' });
		await expect.element(whatsapp).toBeInTheDocument();
		const href = whatsapp.element().getAttribute('href')!;
		expect(href.startsWith('https://wa.me/525500000001?text=')).toBe(true);
		expect(decodeURIComponent(href.split('?text=')[1])).toBe(texto);
		expect(whatsapp.element().getAttribute('target')).toBe('_blank');
		expect(whatsapp.element().getAttribute('rel')).toBe('noopener');
		expect(whatsapp.element().classList.contains('fila')).toBe(true);
		expect(whatsapp.element().classList.contains('boton-secundario')).toBe(false);
		expect(llamar.element().querySelector('svg[data-gesto="telefono"]')).not.toBeNull();
		expect(whatsapp.element().querySelector('svg[data-gesto="whatsapp"]')).not.toBeNull();
		const bloque = document.querySelector('.bloque');
		expect(bloque).not.toBeNull();
		expect(bloque!.contains(llamar.element())).toBe(true);
		expect(bloque!.contains(whatsapp.element())).toBe(true);
		expect(getComputedStyle(llamar.element()).borderTopWidth).toBe('0px');
		expect(getComputedStyle(whatsapp.element()).borderTopWidth).toBe('1px');
		expect((await axe.run(document.body, sinRegion)).violations).toEqual([]);
	});

	it('en la app instalada no abre WhatsApp en otra pestaña', async () => {
		esNativo.valor = true;
		render(ContactoDeCliente, {
			telefono: '0900 000 001',
			pais: 'PY',
			etiquetaWhatsApp: 'Escribir por WhatsApp'
		});

		const whatsapp = page.getByRole('link', { name: 'Escribir por WhatsApp' });
		await expect.element(whatsapp).toHaveAttribute('href', 'https://wa.me/595900000001');
		expect(whatsapp.element().hasAttribute('target')).toBe(false);
		expect(whatsapp.element().hasAttribute('rel')).toBe(false);
		await expect
			.element(page.getByRole('link', { name: 'Llamar' }))
			.toHaveAttribute('href', 'tel:+595900000001');
	});

	it('sin número internacional válido no muestra WhatsApp, y sin teléfono no muestra nada', async () => {
		const sinNumero = render(ContactoDeCliente, {
			telefono: 'casa de Ana',
			pais: 'MX',
			texto: 'Hola',
			etiquetaWhatsApp: 'Mandar por WhatsApp'
		});
		expect(page.getByRole('link').elements()).toEqual([]);
		expect(document.querySelector('.bloque')).toBeNull();
		await sinNumero.unmount();

		const corto = render(ContactoDeCliente, {
			telefono: '911',
			pais: 'MX',
			texto: 'Hola',
			etiquetaWhatsApp: 'Mandar por WhatsApp'
		});
		await expect
			.element(page.getByRole('link', { name: 'Llamar' }))
			.toHaveAttribute('href', 'tel:911');
		expect(page.getByRole('link').elements()).toHaveLength(1);
		expect(document.querySelector('.bloque')).not.toBeNull();
		await corto.unmount();

		const vacio = render(ContactoDeCliente, {
			telefono: '',
			pais: 'MX',
			etiquetaWhatsApp: 'Escribir por WhatsApp'
		});
		expect(page.getByRole('link').elements()).toEqual([]);
		expect(document.querySelector('.bloque')).toBeNull();
		await vacio.unmount();
	});

	it('con enBloque falso no envuelve las filas en un bloque', async () => {
		render(ContactoDeCliente, {
			telefono: '55 0000 0001',
			pais: 'MX',
			etiquetaWhatsApp: 'Mandar por WhatsApp',
			enBloque: false
		});
		await expect.element(page.getByRole('link', { name: 'Llamar' })).toBeInTheDocument();
		expect(document.querySelector('.bloque')).toBeNull();
	});
});
