import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import GrupoDeOpciones from './GrupoDeOpciones.svelte';

const opciones = [
	{ valor: 'sistema', etiqueta: 'Según el teléfono', descripcion: 'Igual que el teléfono.' },
	{ valor: 'claro', etiqueta: 'Claro', descripcion: 'Fondo claro.' },
	{ valor: 'oscuro', etiqueta: 'Oscuro', descripcion: 'Fondo oscuro.' }
];

function propiedades(valor = 'sistema') {
	return {
		leyenda: 'Elige cómo se ve',
		nombre: 'aspecto',
		opciones,
		valor,
		alCambiar: vi.fn()
	};
}

describe('GrupoDeOpciones', () => {
	it('no tiene violaciones de accesibilidad', async () => {
		render(GrupoDeOpciones, propiedades());
		const grupo = document.querySelector('fieldset') as HTMLElement;
		expect((await axe.run(grupo)).violations).toEqual([]);
	});

	it('muestra cada opción con su nombre accesible', async () => {
		render(GrupoDeOpciones, propiedades());
		await expect
			.element(page.getByRole('radio', { name: 'Según el teléfono' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Claro' })).toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Oscuro' })).toBeInTheDocument();
	});

	it('muestra la leyenda y las descripciones', async () => {
		render(GrupoDeOpciones, propiedades());
		await expect.element(page.getByText('Elige cómo se ve')).toBeInTheDocument();
		await expect.element(page.getByText('Igual que el teléfono.')).toBeInTheDocument();
	});

	it('marca la opción elegida', async () => {
		render(GrupoDeOpciones, propiedades('claro'));
		await expect.element(page.getByRole('radio', { name: 'Claro' })).toBeChecked();
		await expect.element(page.getByRole('radio', { name: 'Oscuro' })).not.toBeChecked();
	});

	it('marca otra opción inicial distinta', async () => {
		render(GrupoDeOpciones, propiedades('oscuro'));
		await expect.element(page.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
		await expect.element(page.getByRole('radio', { name: 'Según el teléfono' })).not.toBeChecked();
	});

	it('asocia cada etiqueta como hermana por id sin envolver el control', async () => {
		render(GrupoDeOpciones, propiedades());
		const radio = page.getByRole('radio', { name: 'Claro' }).element() as HTMLInputElement;
		expect(radio.id).toBe('aspecto-claro');
		const etiqueta = document.querySelector('label[for="aspecto-claro"]');
		expect(etiqueta?.textContent).toContain('Claro');
		expect(radio.closest('label')).toBeNull();
	});

	it('la descripcion va por aria-describedby fuera del nombre accesible', async () => {
		render(GrupoDeOpciones, propiedades());
		const radio = page.getByRole('radio', { name: 'Claro' }).element() as HTMLInputElement;
		expect(radio.getAttribute('aria-describedby')).toBe('aspecto-claro-descripcion');
		expect(document.getElementById('aspecto-claro-descripcion')?.textContent).toContain(
			'Fondo claro.'
		);
	});

	it('la explicacion queda fuera del arbol accesible y el radio conserva su nombre solo', async () => {
		render(GrupoDeOpciones, propiedades());
		const radio = page.getByRole('radio', { name: 'Claro' }).element() as HTMLInputElement;
		const descripcion = document.getElementById('aspecto-claro-descripcion');
		expect(descripcion?.getAttribute('aria-hidden')).toBe('true');
		expect(radio.getAttribute('aria-describedby')).toBe('aspecto-claro-descripcion');
		expect(page.getByRole('radio', { name: 'Claro', exact: true }).element()).toBe(radio);
		expect(page.getByRole('paragraph').elements()).toEqual([]);
	});

	it('un clic cambia el valor y llama a alCambiar', async () => {
		const props = propiedades('sistema');
		render(GrupoDeOpciones, props);
		await page.getByRole('radio', { name: 'Oscuro' }).click();
		expect(props.alCambiar).toHaveBeenCalledWith('oscuro');
		await expect.element(page.getByRole('radio', { name: 'Oscuro' })).toBeChecked();
	});

	it('otro clic cambia a otra opción y avisa con su valor', async () => {
		const props = propiedades('oscuro');
		render(GrupoDeOpciones, props);
		await page.getByRole('radio', { name: 'Claro' }).click();
		expect(props.alCambiar).toHaveBeenCalledWith('claro');
		await expect.element(page.getByRole('radio', { name: 'Claro' })).toBeChecked();
	});

	it('tocar la explicación elige la opción y avisa una sola vez', async () => {
		const props = propiedades('sistema');
		render(GrupoDeOpciones, props);
		const descripcion = document.getElementById('aspecto-claro-descripcion') as HTMLElement;
		descripcion.click();
		expect(props.alCambiar).toHaveBeenCalledTimes(1);
		expect(props.alCambiar).toHaveBeenCalledWith('claro');
		await expect.element(page.getByRole('radio', { name: 'Claro', exact: true })).toBeChecked();
		descripcion.click();
		expect(props.alCambiar).toHaveBeenCalledTimes(1);
	});

	it('las etiquetas dan un blanco de 44 píxeles de alto', async () => {
		render(GrupoDeOpciones, propiedades());
		const etiqueta = document.querySelector('label[for="aspecto-claro"]') as HTMLElement;
		expect(etiqueta.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
	});

	it('funciona sin alCambiar', async () => {
		render(GrupoDeOpciones, {
			leyenda: 'Elige cómo se ve',
			nombre: 'aspecto',
			opciones,
			valor: 'sistema'
		});
		await page.getByRole('radio', { name: 'Claro' }).click();
		await expect.element(page.getByRole('radio', { name: 'Claro' })).toBeChecked();
	});
});
