import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import type { Cliente } from '$lib/datos/db';
import type { Moneda } from '$lib/dominio/tipos';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import { sonido } from '$lib/sonido/sonido';
import FormularioDePedido from './FormularioDePedido.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const clientes: Cliente[] = [{ id: 'maria', nombre: 'María', telefono: '0981', creadoEn: 1 }];

function propiedades(extra: Record<string, unknown> = {}) {
	return {
		clientes,
		moneda,
		conAdelanto: true,
		textoBoton: 'Crear pedido',
		onGuardado: () => undefined,
		...extra
	};
}

function pulsar(elemento: Element) {
	(elemento as HTMLElement).click();
}

const AVISO = 'Se recuperó lo que quedó sin guardar.';
const DIAS_EN_MS = 7 * 24 * 60 * 60 * 1000;

function borradorDePedido(): unknown {
	return JSON.parse(leerTexto('borradores') ?? '{}')['pedido-nuevo'];
}

beforeEach(() => {
	localStorage.clear();
});

describe('FormularioDePedido', () => {
	it('muestra cliente, fecha, adelanto, notas y el boton', async () => {
		render(FormularioDePedido, propiedades());

		await expect.element(page.getByRole('combobox', { name: 'Cliente' })).toBeInTheDocument();
		await expect.element(page.getByLabelText('Fecha de entrega')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Adelanto')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Notas')).toBeInTheDocument();
		await expect.element(page.getByRole('button', { name: 'Crear pedido' })).toBeInTheDocument();
		await expect.element(page.getByRole('combobox', { name: 'Cliente' })).not.toBeDisabled();
	});

	it('dice una sola vez, antes del primer campo, que se puede dejar vacío', async () => {
		render(FormularioDePedido, propiedades());
		const frase = page.getByText('Los campos vacíos se pueden completar después.').element();
		const cliente = page.getByRole('combobox', { name: 'Cliente' }).element();
		expect(frase.compareDocumentPosition(cliente) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
		expect(document.querySelector('form')?.textContent).not.toContain('opcional');
	});

	it('guarda sin cliente con adelanto vacio en cero', async () => {
		const guardar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar }));

		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			cliente: { tipo: 'ninguno' },
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			adelantoCentavos: 0,
			notas: ''
		});
	});

	it('guarda con cliente existente, fecha, adelanto y notas', async () => {
		const guardar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar }));

		await page.getByRole('combobox', { name: 'Cliente' }).selectOptions('maria');
		await page.getByLabelText('Fecha de entrega').fill('2026-10-03');
		await page.getByLabelText('Adelanto').fill('200');
		await page.getByLabelText('Notas').fill('Sin azúcar');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			cliente: { tipo: 'existente', id: 'maria' },
			fechaEntrega: '2026-10-03',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			adelantoCentavos: 20000,
			notas: 'Sin azúcar'
		});
	});

	it('muestra la hora solo con fecha, sin mover el foco, y la guarda vacía al quitar la fecha', async () => {
		const guardar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar }));

		await expect.element(page.getByLabelText('Hora de entrega')).not.toBeInTheDocument();
		const fecha = page.getByLabelText('Fecha de entrega');
		await fecha.fill('2026-10-03');
		const hora = page.getByLabelText('Hora de entrega');
		await expect.element(hora).toBeInTheDocument();
		expect(document.activeElement).not.toBe(hora.element());
		await hora.fill('15:30');
		await fecha.fill('');
		await expect.element(page.getByLabelText('Hora de entrega')).not.toBeInTheDocument();
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar.mock.calls[0][0]).toMatchObject({ fechaEntrega: '', horaEntrega: '' });
	});

	it('guarda la hora, el lugar y el costo de envío con sus etiquetas accesibles', async () => {
		const guardar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar }));

		await page.getByLabelText('Fecha de entrega').fill('2026-10-03');
		await page.getByLabelText('Hora de entrega').fill('15:30');
		await page.getByLabelText('Lugar de entrega').fill('Mercado Central');
		await page.getByLabelText('Costo de envío').fill('40');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			cliente: { tipo: 'ninguno' },
			fechaEntrega: '2026-10-03',
			horaEntrega: '15:30',
			lugarEntrega: 'Mercado Central',
			envioCentavos: 4000,
			adelantoCentavos: 0,
			notas: ''
		});
		for (const id of ['pedido-hora', 'pedido-lugar', 'pedido-envio']) {
			const campo = document.getElementById(id);
			expect(campo?.getAttribute('aria-labelledby')).toBe(`${id}-etiqueta`);
			expect(document.getElementById(`${id}-etiqueta`)?.getAttribute('aria-hidden')).toBe('true');
		}
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('con envío inválido muestra el error y lleva el foco a su campo', async () => {
		const guardar = vi.fn();
		const alFallar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar, alFallar }));

		await page.getByLabelText('Costo de envío').fill('tantos');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.element(page.getByText('Escribe un monto válido')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('pedido-envio'));
		expect(document.getElementById('pedido-envio')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('pedido-envio')?.getAttribute('aria-describedby')).toBe(
			'pedido-envio-error'
		);
		expect(alFallar).toHaveBeenCalledTimes(1);
		expect(guardar).not.toHaveBeenCalled();
	});

	it('al elegir cliente nuevo muestra sus campos y el foco no se mueve solo', async () => {
		render(FormularioDePedido, propiedades());

		await expect.element(page.getByLabelText('Nombre del cliente')).not.toBeInTheDocument();
		const select = page.getByRole('combobox', { name: 'Cliente' });
		await select.selectOptions('nuevo');
		await expect.element(page.getByLabelText('Nombre del cliente')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Teléfono, opcional')).toBeInTheDocument();
		expect(document.activeElement).not.toBe(document.getElementById('pedido-nombre'));
	});

	it('guarda el cliente nuevo con nombre y telefono recortados', async () => {
		const guardar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar }));

		await page.getByRole('combobox', { name: 'Cliente' }).selectOptions('nuevo');
		await page.getByLabelText('Nombre del cliente').fill('  Ana  ');
		await page.getByLabelText('Teléfono, opcional').fill('  0981  ');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			cliente: { tipo: 'nuevo', nombre: 'Ana', telefono: '0981' },
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			adelantoCentavos: 0,
			notas: ''
		});
	});

	it('con cliente nuevo sin nombre muestra el error y lleva el foco', async () => {
		const guardar = vi.fn();
		const alFallar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar, alFallar }));

		await page.getByRole('combobox', { name: 'Cliente' }).selectOptions('nuevo');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.element(page.getByText('Escribe el nombre del cliente')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('pedido-nombre'));
		expect(document.getElementById('pedido-nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('pedido-nombre')?.getAttribute('aria-describedby')).toBe(
			'pedido-nombre-error'
		);
		expect(alFallar).toHaveBeenCalledTimes(1);
		expect(guardar).not.toHaveBeenCalled();
	});

	it('con solo espacios en el nombre nuevo pide el nombre', async () => {
		const guardar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar }));

		await page.getByRole('combobox', { name: 'Cliente' }).selectOptions('nuevo');
		await page.getByLabelText('Nombre del cliente').fill('   ');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.element(page.getByText('Escribe el nombre del cliente')).toBeInTheDocument();
		expect(guardar).not.toHaveBeenCalled();
	});

	it('con adelanto invalido muestra el error y lleva el foco', async () => {
		const guardar = vi.fn();
		const alFallar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar, alFallar }));

		await page.getByLabelText('Adelanto').fill('tantos');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.element(page.getByText('Escribe un monto válido')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('pedido-adelanto'));
		expect(alFallar).toHaveBeenCalledTimes(1);
		expect(guardar).not.toHaveBeenCalled();
	});

	it('con el nombre del cliente nuevo repetido muestra el error, enfoca el campo y conserva lo escrito', async () => {
		const alFallar = vi.fn();
		render(
			FormularioDePedido,
			propiedades({
				alFallar,
				onGuardado: () => {
					throw new NombreRepetido();
				}
			})
		);

		await page.getByRole('combobox', { name: 'Cliente' }).selectOptions('nuevo');
		await page.getByLabelText('Nombre del cliente').fill('María');
		await page.getByLabelText('Teléfono, opcional').fill('0981');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect
			.element(
				page.getByText('Ya hay un cliente con ese nombre. Elígelo en la lista o escribe otro.')
			)
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('pedido-nombre'));
		expect(document.getElementById('pedido-nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('pedido-nombre')?.getAttribute('aria-describedby')).toBe(
			'pedido-nombre-error'
		);
		await expect.element(page.getByLabelText('Nombre del cliente')).toHaveValue('María');
		await expect.element(page.getByLabelText('Teléfono, opcional')).toHaveValue('0981');
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('al editar sin conAdelanto no muestra el campo y guarda el adelanto en cero', async () => {
		const guardar = vi.fn();
		render(
			FormularioDePedido,
			propiedades({ conAdelanto: false, onGuardado: guardar, textoBoton: 'Guardar' })
		);

		await expect.element(page.getByLabelText('Adelanto')).not.toBeInTheDocument();
		pulsar(page.getByRole('button', { name: 'Guardar' }).element());
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar).toHaveBeenCalledWith({
			cliente: { tipo: 'ninguno' },
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			adelantoCentavos: 0,
			notas: ''
		});
	});

	it('toma el nombre accesible que recibe', async () => {
		render(FormularioDePedido, propiedades({ nombreAccesible: 'Datos del pedido de María' }));

		await expect
			.element(page.getByRole('form', { name: 'Datos del pedido de María' }))
			.toBeInTheDocument();
	});

	it('muestra Se repite solo con fecha, con sus tres opciones y etiqueta accesible', async () => {
		render(FormularioDePedido, propiedades());

		await expect.element(page.getByRole('combobox', { name: 'Se repite' })).not.toBeInTheDocument();
		await page.getByLabelText('Fecha de entrega').fill('2026-10-03');
		const repite = page.getByRole('combobox', { name: 'Se repite' });
		await expect.element(repite).toBeInTheDocument();
		expect(
			[...repite.element().querySelectorAll('option')].map((opcion) => opcion.textContent?.trim())
		).toEqual(['No se repite', 'Cada semana', 'Cada dos semanas']);
		expect(repite.element().getAttribute('aria-labelledby')).toBe('pedido-repite-etiqueta');
		const etiqueta = document.getElementById('pedido-repite-etiqueta');
		expect(etiqueta?.getAttribute('for')).toBe('pedido-repite');
		expect(etiqueta?.getAttribute('aria-hidden')).toBe('true');
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('guarda repiteCada con fecha y lo deja fuera al quitar la fecha', async () => {
		const guardar = vi.fn();
		render(FormularioDePedido, propiedades({ onGuardado: guardar }));

		await page.getByLabelText('Fecha de entrega').fill('2026-10-03');
		await page.getByRole('combobox', { name: 'Se repite' }).selectOptions('1');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar.mock.calls[0][0]).toMatchObject({
			fechaEntrega: '2026-10-03',
			repiteCada: 1
		});

		await page.getByRole('combobox', { name: 'Se repite' }).selectOptions('2');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(2);
		expect(guardar.mock.calls[1][0]).toMatchObject({
			fechaEntrega: '2026-10-03',
			repiteCada: 2
		});

		await page.getByLabelText('Fecha de entrega').fill('');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(3);
		expect(guardar.mock.calls[2][0].repiteCada).toBeUndefined();
	});

	it('al editar toma la repetición inicial', async () => {
		const guardar = vi.fn();
		render(
			FormularioDePedido,
			propiedades({
				conAdelanto: false,
				textoBoton: 'Guardar',
				onGuardado: guardar,
				inicial: {
					clienteId: null,
					fechaEntrega: '2026-10-03',
					notas: '',
					repiteCada: 2
				}
			})
		);

		await expect.element(page.getByRole('combobox', { name: 'Se repite' })).toHaveValue('2');
		await page.getByRole('button', { name: 'Guardar' }).click();
		await expect.poll(() => guardar.mock.calls.length).toBe(1);
		expect(guardar.mock.calls[0][0]).toMatchObject({ repiteCada: 2 });
	});

	it('no tiene violaciones de accesibilidad al inicio ni con error', async () => {
		render(FormularioDePedido, propiedades());

		expect((await axe.run(document.body)).violations).toEqual([]);
		await page.getByRole('combobox', { name: 'Cliente' }).selectOptions('nuevo');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.element(page.getByText('Escribe el nombre del cliente')).toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('recupera todo lo escrito al desmontar y montar, con aviso fuera de la región global', async () => {
		const primera = render(FormularioDePedido, propiedades({ borrador: 'pedido-nuevo' }));
		await page.getByRole('combobox', { name: 'Cliente' }).selectOptions('nuevo');
		await page.getByLabelText('Nombre del cliente').fill('Ana');
		await page.getByLabelText('Teléfono, opcional').fill('0981');
		await page.getByLabelText('Fecha de entrega').fill('2026-10-03');
		await page.getByLabelText('Hora de entrega').fill('15:30');
		await page.getByLabelText('Repite').selectOptions('1');
		await page.getByLabelText('Lugar de entrega').fill('Mercado Central');
		await page.getByLabelText('Costo de envío').fill('40');
		await page.getByLabelText('Adelanto').fill('200');
		await page.getByLabelText('Notas').fill('Sin azúcar');
		await primera.unmount();

		const segunda = render(FormularioDePedido, propiedades({ borrador: 'pedido-nuevo' }));
		await expect.element(page.getByRole('combobox', { name: 'Cliente' })).toHaveValue('nuevo');
		await expect.element(page.getByLabelText('Nombre del cliente')).toHaveValue('Ana');
		await expect.element(page.getByLabelText('Teléfono, opcional')).toHaveValue('0981');
		await expect.element(page.getByLabelText('Fecha de entrega')).toHaveValue('2026-10-03');
		await expect.element(page.getByLabelText('Hora de entrega')).toHaveValue('15:30');
		await expect.element(page.getByRole('combobox', { name: 'Se repite' })).toHaveValue('1');
		await expect.element(page.getByLabelText('Lugar de entrega')).toHaveValue('Mercado Central');
		await expect.element(page.getByLabelText('Costo de envío')).toHaveValue('40');
		await expect.element(page.getByLabelText('Adelanto')).toHaveValue('200');
		await expect.element(page.getByLabelText('Notas')).toHaveValue('Sin azúcar');
		await expect.element(page.getByText(AVISO)).toBeInTheDocument();
		expect(document.querySelector('[aria-live]')).toBeNull();
		expect((await axe.run(document.body)).violations).toEqual([]);
		await segunda.unmount();
	});

	it('Empezar de cero vacía los campos, quita el aviso, enfoca el primero y suena nuevo', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir').mockImplementation(() => undefined);
		guardarTexto(
			'borradores',
			JSON.stringify({
				'pedido-nuevo': {
					campos: { seleccion: 'nuevo', nombreNuevo: 'Ana', notas: 'Sin azúcar' },
					tocadoEn: Date.now()
				}
			})
		);
		render(FormularioDePedido, propiedades({ borrador: 'pedido-nuevo' }));

		await expect.element(page.getByText(AVISO)).toBeInTheDocument();
		await page.getByRole('button', { name: 'Empezar de cero' }).click();
		await expect.element(page.getByRole('combobox', { name: 'Cliente' })).toHaveValue('');
		await expect.element(page.getByLabelText('Notas')).toHaveValue('');
		await expect.element(page.getByText(AVISO)).not.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('pedido-cliente'));
		expect(reproducir).toHaveBeenCalledWith('nuevo');
		expect(borradorDePedido()).toBeUndefined();
	});

	it('al escribir y volver a vaciar no queda borrador ni aviso', async () => {
		const primera = render(FormularioDePedido, propiedades({ borrador: 'pedido-nuevo' }));
		await page.getByLabelText('Notas').fill('Sin azúcar');
		await expect.poll(() => borradorDePedido()).toBeDefined();
		await page.getByLabelText('Notas').fill('');
		await expect.poll(() => borradorDePedido()).toBeUndefined();
		await primera.unmount();

		render(FormularioDePedido, propiedades({ borrador: 'pedido-nuevo' }));
		await expect.element(page.getByText(AVISO)).not.toBeInTheDocument();
	});

	it('siete días y un minuto después abre en blanco', async () => {
		guardarTexto(
			'borradores',
			JSON.stringify({
				'pedido-nuevo': {
					campos: { notas: 'Sin azúcar' },
					tocadoEn: Date.now() - DIAS_EN_MS - 60 * 1000
				}
			})
		);
		render(FormularioDePedido, propiedades({ borrador: 'pedido-nuevo' }));

		await expect.element(page.getByLabelText('Notas')).toHaveValue('');
		await expect.element(page.getByText(AVISO)).not.toBeInTheDocument();
	});

	it('con almacenamiento roto abre en blanco', async () => {
		guardarTexto('borradores', '{roto');
		render(FormularioDePedido, propiedades({ borrador: 'pedido-nuevo' }));

		await expect.element(page.getByLabelText('Notas')).toHaveValue('');
		await expect.element(page.getByText(AVISO)).not.toBeInTheDocument();
	});

	it('al guardar bien borra el borrador y nada lo vuelve a escribir al desmontar', async () => {
		const primera = render(FormularioDePedido, propiedades({ borrador: 'pedido-nuevo' }));
		await page.getByLabelText('Notas').fill('Sin azúcar');
		await expect.poll(() => borradorDePedido()).toBeDefined();
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect.poll(() => borradorDePedido()).toBeUndefined();
		await primera.unmount();
		expect(borradorDePedido()).toBeUndefined();

		render(FormularioDePedido, propiedades({ borrador: 'pedido-nuevo' }));
		await expect.element(page.getByLabelText('Notas')).toHaveValue('');
		await expect.element(page.getByText(AVISO)).not.toBeInTheDocument();
	});

	it('con nombre repetido conserva el borrador', async () => {
		render(
			FormularioDePedido,
			propiedades({
				borrador: 'pedido-nuevo',
				onGuardado: () => {
					throw new NombreRepetido();
				}
			})
		);

		await page.getByRole('combobox', { name: 'Cliente' }).selectOptions('nuevo');
		await page.getByLabelText('Nombre del cliente').fill('María');
		await page.getByRole('button', { name: 'Crear pedido' }).click();
		await expect
			.element(
				page.getByText('Ya hay un cliente con ese nombre. Elígelo en la lista o escribe otro.')
			)
			.toBeInTheDocument();
		await expect
			.poll(() => (borradorDePedido() as { campos: { nombreNuevo: string } })?.campos?.nombreNuevo)
			.toBe('María');
	});
});
