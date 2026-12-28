import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import FormularioDeReceta from './FormularioDeReceta.svelte';

function borradorDeReceta(): unknown {
	return JSON.parse(leerTexto('borradores') ?? '{}')['receta-nueva'];
}

beforeEach(() => {
	localStorage.clear();
});

describe('FormularioDeReceta', () => {
	it('usa campos numéricos de texto y no deshabilita guardar', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		expect(document.getElementById('piezas')).toHaveAttribute('type', 'text');
		expect(document.getElementById('piezas')).toHaveAttribute('inputmode', 'numeric');
		await expect.element(page.getByRole('button', { name: 'Guardar receta' })).not.toBeDisabled();
	});

	it('el botón de guardar no lleva ícono', () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		expect(
			page.getByRole('button', { name: 'Guardar receta' }).element().querySelector('svg')
		).toBeNull();
	});

	it('no pide el recargo propio en el formulario de datos', () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		expect(document.getElementById('recargo')).toBeNull();
		expect(page.getByLabelText('Recargo propio, en por ciento, opcional').elements()).toHaveLength(
			0
		);
	});

	it('muestra el error del nombre y enfoca ese campo', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect.element(page.getByText('Escribe el nombre de la receta')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('nombre'));
	});

	it('avisa una vez al fallar y no avisa al guardar', async () => {
		const alFallar = vi.fn();
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar, alFallar });
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(alFallar).toHaveBeenCalledTimes(1);

		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('12');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('rechaza piezas decimales', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36,5');
		expect(page.getByLabelText('Piezas por tanda').element()).toHaveValue('36,5');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect.element(page.getByText('Escribe un número entero de piezas')).toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();
	});

	it('guarda el nombre, las piezas y la preparación sin pedir el recargo', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Galletas',
			piezas: 36,
			preparacion: ''
		});
	});

	it('lee la coma de miles en las piezas', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('1,200');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			nombre: 'Galletas',
			piezas: 1200,
			preparacion: ''
		});
	});

	it('con el nombre repetido muestra el error, enfoca el campo y conserva lo escrito', async () => {
		const alFallar = vi.fn();
		render(FormularioDeReceta, {
			alFallar,
			onGuardado: () => {
				throw new NombreRepetido();
			}
		});
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('1,200');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect
			.element(page.getByText('Ese nombre ya está en uso. Escribe otro.'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('nombre'));
		expect(document.getElementById('nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('nombre')?.getAttribute('aria-describedby')).toBe(
			'nombre-error'
		);
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('Galletas');
		await expect.element(page.getByLabelText('Piezas por tanda')).toHaveValue('1,200');
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		const resultado = await axe.run(document.body);
		expect(resultado.violations).toEqual([]);
	});

	it('en modo edición arranca con los valores y ofrece guardar cambios', async () => {
		render(FormularioDeReceta, {
			onGuardado: () => undefined,
			inicial: { nombre: 'Galletas', piezas: 36, preparacion: '' }
		});
		await expect.element(page.getByRole('heading', { name: 'Editar receta' })).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Guardar cambios' })).toBeInTheDocument();
		expect(page.getByLabelText('Nombre').element()).toHaveValue('Galletas');
		expect(page.getByLabelText('Piezas por tanda').element()).toHaveValue('36');
	});

	it('en modo edición guarda los cambios sin vaciar los campos', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, {
			onGuardado: guardar,
			inicial: { nombre: 'Galletas', piezas: 36, preparacion: '' }
		});
		await page.getByLabelText('Nombre').fill('Galletas de mantequilla');
		await page.getByLabelText('Piezas por tanda').fill('24');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Galletas de mantequilla',
			piezas: 24,
			preparacion: ''
		});
		expect(page.getByLabelText('Nombre').element()).toHaveValue('Galletas de mantequilla');
		expect(page.getByLabelText('Piezas por tanda').element()).toHaveValue('24');
	});

	it('en modo edición el nombre vacío enfoca ese campo con error', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, {
			onGuardado: guardar,
			inicial: { nombre: 'Galletas', piezas: 36, preparacion: '' }
		});
		await page.getByLabelText('Nombre').fill('');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		await expect.element(page.getByText('Escribe el nombre de la receta')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('nombre'));
		expect(document.getElementById('nombre')).toHaveAttribute('aria-invalid', 'true');
		expect(guardar).not.toHaveBeenCalled();
	});

	it('en modo edición arranca con la preparación guardada', async () => {
		render(FormularioDeReceta, {
			onGuardado: () => undefined,
			inicial: {
				nombre: 'Galletas',
				piezas: 36,
				preparacion: 'Mezclar\nHornear'
			}
		});
		expect(page.getByLabelText('Preparación, un paso por renglón, opcional').element()).toHaveValue(
			'Mezclar\nHornear'
		);
	});

	it('manda la preparación escrita al guardar en alta', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36');
		await page
			.getByLabelText('Preparación, un paso por renglón, opcional')
			.fill('Mezclar\nHornear');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Galletas',
			piezas: 36,
			preparacion: 'Mezclar\nHornear'
		});
	});

	it('manda la preparación escrita al guardar en edición', async () => {
		const guardarEdicion = vi.fn();
		render(FormularioDeReceta, {
			onGuardado: guardarEdicion,
			inicial: { nombre: 'Galletas', piezas: 36, preparacion: '' }
		});
		await page.getByLabelText('Preparación, un paso por renglón, opcional').fill('Acremar');
		await page.getByRole('button', { name: 'Guardar cambios' }).click();
		expect(guardarEdicion).toHaveBeenLastCalledWith({
			nombre: 'Galletas',
			piezas: 36,
			preparacion: 'Acremar'
		});
	});

	it('en modo alta vacía la preparación al guardar', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36');
		await page.getByLabelText('Preparación, un paso por renglón, opcional').fill('Mezclar');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(page.getByLabelText('Preparación, un paso por renglón, opcional').element()).toHaveValue(
			''
		);
	});

	it('muestra el área de preparación con seis renglones y sin violaciones', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		const area = document.getElementById('preparacion');
		expect(area?.tagName.toLowerCase()).toBe('textarea');
		expect(area).toHaveAttribute('rows', '6');
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('muestra el titulo por defecto', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		await expect.element(page.getByRole('heading', { name: 'Agregar receta' })).toBeInTheDocument();
	});

	it('sin titulo nombra el formulario con el mismo texto', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined, mostrarTitulo: false });
		await expect
			.element(page.getByRole('heading', { name: 'Agregar receta' }))
			.not.toBeInTheDocument();
		await expect.element(page.getByRole('form', { name: 'Agregar receta' })).toBeInTheDocument();
	});

	it('pide los minutos de trabajo como entero después de las piezas', async () => {
		render(FormularioDeReceta, { onGuardado: () => undefined });
		const minutos = document.getElementById('minutos-de-trabajo');
		expect(minutos).toHaveAttribute('type', 'text');
		expect(minutos).toHaveAttribute('inputmode', 'numeric');
		expect(minutos).toHaveAttribute('pattern', '[0-9]*');
		const piezas = document.getElementById('piezas')!;
		expect(
			piezas.compareDocumentPosition(minutos!) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
	});

	it('rechaza minutos decimales, muestra el error y enfoca el campo', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36');
		await page.getByLabelText('Minutos de trabajo por tanda, opcional').fill('90,5');
		await page.getByRole('button', { name: 'Guardar receta' }).click();

		await expect.element(page.getByText('Escribe un número entero de minutos')).toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(document.getElementById('minutos-de-trabajo'));
		expect(document.getElementById('minutos-de-trabajo')).toHaveAttribute('aria-invalid', 'true');
		expect(document.getElementById('minutos-de-trabajo')).toHaveAttribute(
			'aria-describedby',
			'minutos-de-trabajo-error'
		);
	});

	it('guarda los minutos escritos y los deja vacíos cuando no se escriben', async () => {
		const guardar = vi.fn();
		render(FormularioDeReceta, { onGuardado: guardar });
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36');
		await page.getByLabelText('Minutos de trabajo por tanda, opcional').fill('90');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Galletas',
			piezas: 36,
			preparacion: '',
			minutosDeTrabajo: 90
		});

		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36');
		await page.getByLabelText('Minutos de trabajo por tanda, opcional').fill('');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		expect(guardar).toHaveBeenLastCalledWith({
			nombre: 'Galletas',
			piezas: 36,
			preparacion: ''
		});
	});

	it('en modo edición arranca con los minutos guardados', async () => {
		render(FormularioDeReceta, {
			onGuardado: () => undefined,
			inicial: {
				nombre: 'Galletas',
				piezas: 36,
				preparacion: '',
				minutosDeTrabajo: 90
			}
		});
		expect(page.getByLabelText('Minutos de trabajo por tanda, opcional').element()).toHaveValue(
			'90'
		);
	});

	it('recupera lo escrito al volver a entrar y borra el borrador al guardar bien', async () => {
		const primera = render(FormularioDeReceta, {
			borrador: 'receta-nueva',
			onGuardado: () => undefined
		});
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36');
		await page
			.getByLabelText('Preparación, un paso por renglón, opcional')
			.fill('Hornear 15 minutos');
		await expect.poll(() => borradorDeReceta()).toBeDefined();
		await primera.unmount();

		const segunda = render(FormularioDeReceta, {
			borrador: 'receta-nueva',
			onGuardado: () => undefined
		});
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('Galletas');
		await expect.element(page.getByLabelText('Piezas por tanda')).toHaveValue('36');
		await expect
			.element(page.getByLabelText('Preparación, un paso por renglón, opcional'))
			.toHaveValue('Hornear 15 minutos');
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.toBeInTheDocument();

		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect.poll(() => borradorDeReceta()).toBeUndefined();
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.not.toBeInTheDocument();
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('');
		await segunda.unmount();

		render(FormularioDeReceta, { borrador: 'receta-nueva', onGuardado: () => undefined });
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.not.toBeInTheDocument();
	});

	it('editar no guarda ni recupera borradores aunque haya uno de alta', async () => {
		const inicial = {
			nombre: 'Galletas de siempre',
			piezas: 12,
			preparacion: 'La de siempre'
		};
		guardarTexto(
			'borradores',
			JSON.stringify({
				'receta-nueva': {
					campos: { nombre: 'Borrador', piezas: '99', preparacion: 'Sin guardar' },
					tocadoEn: Date.now()
				}
			})
		);
		const primera = render(FormularioDeReceta, { onGuardado: () => undefined, inicial });
		await page.getByLabelText('Preparación, un paso por renglón, opcional').fill('Editada');
		expect(borradorDeReceta()).toMatchObject({
			campos: { nombre: 'Borrador', piezas: '99', preparacion: 'Sin guardar' }
		});
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.not.toBeInTheDocument();
		await primera.unmount();

		render(FormularioDeReceta, { onGuardado: () => undefined, inicial });
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('Galletas de siempre');
		await expect.element(page.getByLabelText('Piezas por tanda')).toHaveValue('12');
		await expect
			.element(page.getByLabelText('Preparación, un paso por renglón, opcional'))
			.toHaveValue('La de siempre');
	});

	it('al guardar una receta y escribir la segunda, la segunda se recupera al volver', async () => {
		const primera = render(FormularioDeReceta, {
			borrador: 'receta-nueva',
			onGuardado: () => undefined
		});
		await page.getByLabelText('Nombre').fill('Galletas');
		await page.getByLabelText('Piezas por tanda').fill('36');
		await page.getByRole('button', { name: 'Guardar receta' }).click();
		await expect.poll(() => borradorDeReceta()).toBeUndefined();

		await page.getByLabelText('Nombre').fill('Tarta');
		await page.getByLabelText('Piezas por tanda').fill('8');
		await expect.poll(() => borradorDeReceta()).toBeDefined();
		await primera.unmount();

		render(FormularioDeReceta, { borrador: 'receta-nueva', onGuardado: () => undefined });
		await expect.element(page.getByLabelText('Nombre')).toHaveValue('Tarta');
		await expect.element(page.getByLabelText('Piezas por tanda')).toHaveValue('8');
	});
});
