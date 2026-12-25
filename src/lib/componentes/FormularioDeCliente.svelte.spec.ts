import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import FormularioDeCliente from './FormularioDeCliente.svelte';

function propiedades(extra: Record<string, unknown> = {}) {
	return {
		titulo: 'Agregar cliente',
		textoBoton: 'Guardar cliente',
		onGuardado: () => undefined,
		identificador: 'cliente',
		...extra
	};
}

describe('FormularioDeCliente', () => {
	it('muestra el titulo, los campos y el boton', async () => {
		render(FormularioDeCliente, propiedades());

		await expect
			.element(page.getByRole('heading', { name: 'Agregar cliente' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('textbox', { name: 'Nombre' })).toBeInTheDocument();
		await expect
			.element(page.getByRole('textbox', { name: 'Teléfono, opcional' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Guardar cliente' })).toBeInTheDocument();
	});

	it('no deshabilita el boton si el nombre esta vacio', async () => {
		render(FormularioDeCliente, propiedades());

		await expect.element(page.getByRole('button', { name: 'Guardar cliente' })).not.toBeDisabled();
	});

	it('con el nombre vacio muestra el error y lleva el foco al campo', async () => {
		const alFallar = vi.fn();
		render(FormularioDeCliente, propiedades({ alFallar }));

		await page.getByRole('button', { name: 'Guardar cliente' }).click();
		await expect.element(page.getByText('Escribe el nombre del cliente')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('cliente-nombre'));
		expect(document.getElementById('cliente-nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('cliente-nombre')?.getAttribute('aria-describedby')).toBe(
			'cliente-nombre-error'
		);
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('con solo espacios muestra el mismo error y avisa', async () => {
		const alFallar = vi.fn();
		render(FormularioDeCliente, propiedades({ alFallar }));

		await page.getByRole('textbox', { name: 'Nombre' }).fill('   ');
		await page.getByRole('button', { name: 'Guardar cliente' }).click();
		await expect.element(page.getByText('Escribe el nombre del cliente')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('cliente-nombre'));
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('el telefono es opcional y se guarda recortado', async () => {
		const guardar = vi.fn();
		render(FormularioDeCliente, propiedades({ onGuardado: guardar }));

		await page.getByRole('textbox', { name: 'Nombre' }).fill('  María  ');
		await page.getByRole('textbox', { name: 'Teléfono, opcional' }).fill('  0981 123 456  ');
		await page.getByRole('button', { name: 'Guardar cliente' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({ nombre: 'María', telefono: '0981 123 456' });
	});

	it('guarda con el telefono vacio cuando no se escribe', async () => {
		const guardar = vi.fn();
		render(FormularioDeCliente, propiedades({ onGuardado: guardar }));

		await page.getByRole('textbox', { name: 'Nombre' }).fill('María');
		await page.getByRole('button', { name: 'Guardar cliente' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({ nombre: 'María', telefono: '' });
	});

	it('en modo agregar vacia los campos y el foco vuelve a Nombre', async () => {
		render(FormularioDeCliente, propiedades({ onGuardado: () => undefined }));

		await page.getByRole('textbox', { name: 'Nombre' }).fill('María');
		await page.getByRole('textbox', { name: 'Teléfono, opcional' }).fill('0981 123 456');
		await page.getByRole('button', { name: 'Guardar cliente' }).click();
		await expect.element(page.getByRole('textbox', { name: 'Nombre' })).toHaveValue('');
		await expect.element(page.getByRole('textbox', { name: 'Teléfono, opcional' })).toHaveValue('');
		await expect.poll(() => document.activeElement).toBe(document.getElementById('cliente-nombre'));
	});

	it('en modo editar conserva lo guardado y el foco no se mueve', async () => {
		const guardar = vi.fn();
		render(
			FormularioDeCliente,
			propiedades({
				titulo: 'Editar cliente',
				textoBoton: 'Guardar cambios',
				inicial: { nombre: 'María', telefono: '0981' },
				onGuardado: guardar,
				identificador: 'cliente-editar'
			})
		);

		await page.getByRole('textbox', { name: 'Nombre' }).fill('  María López  ');
		const boton = page.getByRole('button', { name: 'Guardar cambios' });
		await boton.click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({ nombre: 'María López', telefono: '0981' });
		await expect.element(page.getByRole('textbox', { name: 'Nombre' })).toHaveValue('María López');
		await expect.poll(() => document.activeElement).toBe(boton.element());
	});

	it('con el nombre repetido muestra el error, enfoca el campo y conserva lo escrito', async () => {
		const alFallar = vi.fn();
		render(
			FormularioDeCliente,
			propiedades({
				alFallar,
				onGuardado: () => {
					throw new NombreRepetido();
				}
			})
		);

		await page.getByRole('textbox', { name: 'Nombre' }).fill('María');
		await page.getByRole('textbox', { name: 'Teléfono, opcional' }).fill('0981 123 456');
		await page.getByRole('button', { name: 'Guardar cliente' }).click();
		await expect
			.element(page.getByText('Ese nombre ya está en uso. Escribe otro.'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('cliente-nombre'));
		expect(document.getElementById('cliente-nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('cliente-nombre')?.getAttribute('aria-describedby')).toBe(
			'cliente-nombre-error'
		);
		await expect.element(page.getByRole('textbox', { name: 'Nombre' })).toHaveValue('María');
		await expect
			.element(page.getByRole('textbox', { name: 'Teléfono, opcional' }))
			.toHaveValue('0981 123 456');
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('si onGuardado desmonta el formulario, no queda ningún error sin atrapar', async () => {
		const errores: unknown[] = [];
		const alError = (evento: ErrorEvent) => {
			errores.push(evento.error ?? evento.message);
			evento.preventDefault();
		};
		const alRechazar = (evento: PromiseRejectionEvent) => {
			errores.push(evento.reason);
			evento.preventDefault();
		};
		window.addEventListener('error', alError);
		window.addEventListener('unhandledrejection', alRechazar);
		try {
			const vista = render(
				FormularioDeCliente,
				propiedades({
					onGuardado: () => {
						vista.unmount();
					}
				})
			);
			await page.getByRole('textbox', { name: 'Nombre' }).fill('María');
			await page.getByRole('button', { name: 'Guardar cliente' }).click();
			await new Promise((resolver) => setTimeout(resolver, 10));
			expect(errores).toEqual([]);
		} finally {
			window.removeEventListener('error', alError);
			window.removeEventListener('unhandledrejection', alRechazar);
		}
	});

	it('no tiene violaciones de accesibilidad al inicio ni con error', async () => {
		render(FormularioDeCliente, propiedades());

		expect((await axe.run(document.body)).violations).toEqual([]);
		await page.getByRole('button', { name: 'Guardar cliente' }).click();
		await expect.element(page.getByText('Escribe el nombre del cliente')).toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('con la opción apagada no muestra el país y no lo manda', async () => {
		const guardar = vi.fn();
		render(FormularioDeCliente, propiedades({ onGuardado: guardar }));

		expect(page.getByRole('combobox', { name: 'País' }).elements()).toEqual([]);
		await page.getByRole('textbox', { name: 'Nombre' }).fill('María');
		await page.getByRole('button', { name: 'Guardar cliente' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({ nombre: 'María', telefono: '' });
	});

	it('con la opción encendida muestra País después del teléfono y guarda el elegido', async () => {
		const guardar = vi.fn();
		render(
			FormularioDeCliente,
			propiedades({ conPais: true, paisInicial: 'PY', onGuardado: guardar })
		);

		const pais = page.getByRole('combobox', { name: 'País' });
		await expect.element(pais).toHaveValue('PY');
		const telefono = page.getByRole('textbox', { name: 'Teléfono, opcional' }).element();
		expect(
			telefono.compareDocumentPosition(pais.element()) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
		expect((await axe.run(document.body)).violations).toEqual([]);

		await page.getByRole('textbox', { name: 'Nombre' }).fill('María');
		await page.getByRole('textbox', { name: 'Teléfono, opcional' }).fill('900000001');
		await pais.selectOptions('MX');
		await page.getByRole('button', { name: 'Guardar cliente' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			nombre: 'María',
			telefono: '900000001',
			pais: 'MX'
		});
	});
});
