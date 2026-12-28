import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import type { Moneda } from '$lib/dominio/tipos';
import FormularioDeDecoracion from './FormularioDeDecoracion.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

function propiedades(extra: Record<string, unknown> = {}) {
	return {
		moneda,
		textoBoton: 'Guardar decoración',
		onGuardado: () => undefined,
		identificador: 'decoracion',
		...extra
	};
}

describe('FormularioDeDecoracion', () => {
	it('el botón de guardar no lleva ícono ni al agregar ni al editar', async () => {
		const agregar = render(FormularioDeDecoracion, propiedades());
		expect(
			page.getByRole('button', { name: 'Guardar decoración' }).element().querySelector('svg')
		).toBeNull();
		await agregar.unmount();

		render(
			FormularioDeDecoracion,
			propiedades({
				inicial: { nombre: 'Crema', precioCentavos: 3500 },
				textoBoton: 'Guardar cambios'
			})
		);
		expect(
			page.getByRole('button', { name: 'Guardar cambios' }).element().querySelector('svg')
		).toBeNull();
	});

	it('acerca la etiqueta del nombre a su campo como la del precio', () => {
		render(FormularioDeDecoracion, propiedades());

		const etiquetaNombre = document.getElementById('decoracion-nombre-etiqueta')!;
		const campoNombre = document.getElementById('decoracion-nombre')!;
		const etiquetaPrecio = document.getElementById('decoracion-precio-etiqueta')!;
		const campoPrecio = document.getElementById('decoracion-precio')!;
		const distanciaNombre =
			campoNombre.getBoundingClientRect().top - etiquetaNombre.getBoundingClientRect().bottom;
		const distanciaPrecio =
			campoPrecio.getBoundingClientRect().top - etiquetaPrecio.getBoundingClientRect().bottom;
		expect(Math.abs(distanciaNombre - distanciaPrecio)).toBeLessThan(1);
	});

	it('no deshabilita el botón cuando faltan datos', async () => {
		render(FormularioDeDecoracion, propiedades());

		await expect
			.element(page.getByRole('button', { name: 'Guardar decoración' }))
			.not.toBeDisabled();
	});

	it('con el nombre vacío muestra el error y enfoca el nombre', async () => {
		const alFallar = vi.fn();
		render(FormularioDeDecoracion, propiedades({ alFallar }));

		await page.getByRole('textbox', { name: 'Nombre' }).fill('   ');
		await page.getByRole('button', { name: 'Guardar decoración' }).click();
		await expect.element(page.getByText('Escribe el nombre del extra')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('decoracion-nombre'));
		expect(document.getElementById('decoracion-nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('decoracion-nombre')?.getAttribute('aria-describedby')).toBe(
			'decoracion-nombre-error'
		);
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('con el precio inválido muestra el error y enfoca el precio', async () => {
		const alFallar = vi.fn();
		render(FormularioDeDecoracion, propiedades({ alFallar }));

		await page.getByRole('textbox', { name: 'Nombre' }).fill('Crema');
		await page.getByRole('textbox', { name: 'Precio por pieza' }).fill('abc');
		await page.getByRole('button', { name: 'Guardar decoración' }).click();
		await expect.element(page.getByText('Escribe un precio válido')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('decoracion-precio'));
		expect(document.getElementById('decoracion-precio')?.getAttribute('aria-invalid')).toBe('true');
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('guarda el nombre recortado y el precio con coma como centavos', async () => {
		const guardar = vi.fn();
		render(FormularioDeDecoracion, propiedades({ onGuardado: guardar }));

		await page.getByRole('textbox', { name: 'Nombre' }).fill('  Crema  ');
		await page.getByRole('textbox', { name: 'Precio por pieza' }).fill('25,50');
		await page.getByRole('button', { name: 'Guardar decoración' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({ nombre: 'Crema', precioCentavos: 2550 });
	});

	it('con el nombre repetido muestra el error, enfoca el campo y conserva lo escrito', async () => {
		const alFallar = vi.fn();
		render(
			FormularioDeDecoracion,
			propiedades({
				alFallar,
				onGuardado: () => {
					throw new NombreRepetido();
				}
			})
		);

		await page.getByRole('textbox', { name: 'Nombre' }).fill('Crema');
		await page.getByRole('textbox', { name: 'Precio por pieza' }).fill('1,500');
		await page.getByRole('button', { name: 'Guardar decoración' }).click();
		await expect
			.element(page.getByText('Ese nombre ya está en uso. Escribe otro.'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('decoracion-nombre'));
		expect(document.getElementById('decoracion-nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('decoracion-nombre')?.getAttribute('aria-describedby')).toBe(
			'decoracion-nombre-error'
		);
		await expect.element(page.getByRole('textbox', { name: 'Nombre' })).toHaveValue('Crema');
		await expect
			.element(page.getByRole('textbox', { name: 'Precio por pieza' }))
			.toHaveValue('1,500');
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('oculta las etiquetas y nombra los campos una sola vez', async () => {
		render(FormularioDeDecoracion, propiedades());

		const etiquetaNombre = document.getElementById('decoracion-nombre-etiqueta');
		expect(etiquetaNombre?.getAttribute('for')).toBe('decoracion-nombre');
		expect(etiquetaNombre?.getAttribute('aria-hidden')).toBe('true');
		await expect
			.element(page.getByRole('textbox', { name: 'Nombre' }))
			.toHaveAttribute('aria-labelledby', 'decoracion-nombre-etiqueta');

		const etiquetaPrecio = document.getElementById('decoracion-precio-etiqueta');
		expect(etiquetaPrecio?.getAttribute('for')).toBe('decoracion-precio');
		expect(etiquetaPrecio?.getAttribute('aria-hidden')).toBe('true');
		await expect
			.element(page.getByRole('textbox', { name: 'Precio por pieza' }))
			.toHaveAttribute('aria-labelledby', 'decoracion-precio-etiqueta');
	});
});
