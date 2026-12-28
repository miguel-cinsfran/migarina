import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import { leerTexto } from '$lib/preferencias/guardadas';
import { sonido } from '$lib/sonido/sonido';
import FormularioDeCompra from './FormularioDeCompra.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

function borradorDeMercancia(): unknown {
	return JSON.parse(leerTexto('borradores') ?? '{}')['mercancia-nueva'];
}

beforeEach(() => {
	resetearAvisoVisible();
	localStorage.clear();
});

afterEach(() => {
	vi.restoreAllMocks();
});

describe('FormularioDeCompra', () => {
	it('usa campos de texto y nunca deshabilita sus botones', async () => {
		render(FormularioDeCompra, { moneda, onGuardado: () => undefined });
		expect(document.querySelectorAll('input[inputmode="numeric"][type="text"]')).toHaveLength(1);
		expect(document.querySelectorAll('input[inputmode="decimal"][type="text"]')).toHaveLength(2);
		await expect.element(page.getByRole('button', { name: 'Guardar compra' })).not.toBeDisabled();
	});

	it('quita el más de guardar y lo pone en agregar gasto', async () => {
		const vista = render(FormularioDeCompra, { moneda, onGuardado: () => undefined });
		expect(
			page.getByRole('button', { name: 'Guardar compra' }).element().querySelector('svg')
		).toBeNull();
		const agregar = page.getByRole('button', { name: 'Agregar gasto' }).element();
		expect(agregar.querySelector('svg[data-gesto="mas"]')).not.toBeNull();
		await vista.unmount();

		render(FormularioDeCompra, {
			moneda,
			onGuardado: () => undefined,
			onCancelado: () => undefined
		});
		expect(
			page.getByRole('button', { name: 'Guardar compra' }).element().querySelector('svg')
		).toBeNull();
	});

	it('agrupa los gastos del viaje sin recuadro', async () => {
		render(FormularioDeCompra, { moneda, onGuardado: () => undefined });
		const grupo = page
			.getByRole('group', { name: M.mercancias.gastosViaje })
			.element() as HTMLElement;
		const estilo = getComputedStyle(grupo);
		expect(estilo.borderTopWidth).toBe('0px');
		expect(estilo.borderRightWidth).toBe('0px');
		expect(estilo.borderBottomWidth).toBe('0px');
		expect(estilo.borderLeftWidth).toBe('0px');
		const tamano = (selector: string) =>
			parseFloat(getComputedStyle(grupo.querySelector(selector)!).fontSize);
		expect(tamano('legend')).toBeGreaterThan(tamano('label'));
	});

	it('agrega otro renglón y enfoca su concepto', async () => {
		render(FormularioDeCompra, { moneda, onGuardado: () => undefined });
		await page.getByRole('button', { name: 'Agregar gasto' }).click();
		expect(document.querySelectorAll('input').length).toBe(7);
		expect(document.activeElement).toBe(document.getElementById('compra-concepto-1'));
	});

	it('no guarda una cantidad que no sea un entero', async () => {
		let guardado = false;
		render(FormularioDeCompra, {
			moneda,
			onGuardado: () => {
				guardado = true;
			}
		});
		await page.getByRole('textbox', { name: 'Cantidad de unidades' }).fill('10,5');
		await page.getByRole('button', { name: 'Guardar compra' }).click();
		await expect
			.element(page.getByText('Escribe un número entero de unidades'))
			.toBeInTheDocument();
		expect(guardado).toBe(false);
	});

	it('entrega los montos en centavos', async () => {
		let recibido: unknown;
		render(FormularioDeCompra, {
			moneda,
			onGuardado: (datos) => {
				recibido = datos;
			}
		});
		await page.getByRole('textbox', { name: 'Nombre de la mercancía' }).fill('Plato');
		await page.getByRole('textbox', { name: 'Cantidad de unidades' }).fill('10');
		await page.getByRole('textbox', { name: 'Precio pagado por cada unidad' }).fill('15');
		await page.getByRole('textbox', { name: 'Concepto' }).fill('Pasaje');
		await page.getByRole('textbox', { name: 'Monto' }).fill('20');
		await page.getByRole('button', { name: 'Guardar compra' }).click();
		expect(recibido).toEqual({
			nombre: 'Plato',
			cantidad: 10,
			precioUnitarioCentavos: 1500,
			gastos: [{ concepto: 'Pasaje', montoCentavos: 2000 }]
		});
	});

	it('con el nombre repetido muestra el error, enfoca el campo y conserva lo escrito', async () => {
		const alFallar = vi.fn();
		render(FormularioDeCompra, {
			moneda,
			alFallar,
			onGuardado: () => {
				throw new NombreRepetido();
			}
		});
		await page.getByRole('textbox', { name: 'Nombre de la mercancía' }).fill('Plato');
		await page.getByRole('textbox', { name: 'Cantidad de unidades' }).fill('1,200');
		await page.getByRole('textbox', { name: 'Precio pagado por cada unidad' }).fill('1,500');
		await page.getByRole('button', { name: 'Guardar compra' }).click();
		await expect
			.element(page.getByText('Ese nombre ya está en uso. Escribe otro.'))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('compra-nombre'));
		expect(document.getElementById('compra-nombre')?.getAttribute('aria-invalid')).toBe('true');
		expect(document.getElementById('compra-nombre')?.getAttribute('aria-describedby')).toBe(
			'compra-nombre-error'
		);
		await expect
			.element(page.getByRole('textbox', { name: 'Nombre de la mercancía' }))
			.toHaveValue('Plato');
		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad de unidades' }))
			.toHaveValue('1,200');
		await expect
			.element(page.getByRole('textbox', { name: 'Precio pagado por cada unidad' }))
			.toHaveValue('1,500');
		expect(alFallar).toHaveBeenCalledTimes(1);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(FormularioDeCompra, { moneda, onGuardado: () => undefined });
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('ignora un renglon de gasto que quedo vacio del todo', async () => {
		let recibido: unknown = null;
		render(FormularioDeCompra, {
			moneda,
			onGuardado: (datos: unknown) => {
				recibido = datos;
			}
		});
		await page.getByLabelText('Nombre de la mercancía').fill('Plato');
		await page.getByLabelText('Cantidad de unidades').fill('10');
		await page.getByLabelText('Precio pagado por cada unidad').fill('15');
		await page.getByRole('button', { name: 'Agregar gasto' }).click();
		await page.getByRole('button', { name: 'Guardar compra' }).click();
		expect(recibido).toMatchObject({ nombre: 'Plato', cantidad: 10, gastos: [] });
	});

	it('muestra el titulo por defecto', async () => {
		render(FormularioDeCompra, { moneda, onGuardado: () => undefined });
		await expect
			.element(page.getByRole('heading', { name: 'Agregar mercancía' }))
			.toBeInTheDocument();
	});

	it('sin titulo nombra el formulario con el mismo texto', async () => {
		render(FormularioDeCompra, { moneda, onGuardado: () => undefined, mostrarTitulo: false });
		await expect
			.element(page.getByRole('heading', { name: 'Agregar mercancía' }))
			.not.toBeInTheDocument();
		await expect.element(page.getByRole('form', { name: 'Agregar mercancía' })).toBeInTheDocument();
	});

	it('sin onCancelado no muestra el boton Cancelar', async () => {
		render(FormularioDeCompra, { moneda, onGuardado: () => undefined });
		expect(page.getByRole('button', { name: 'Cancelar' }).elements()).toHaveLength(0);
	});

	it('con onCancelado pone Cancelar antes de Guardar y cancela sin validar', async () => {
		const alCancelar = vi.fn();
		const onGuardado = vi.fn();
		render(FormularioDeCompra, { moneda, onGuardado, onCancelado: alCancelar });

		const cancelar = page.getByRole('button', { name: 'Cancelar' }).element();
		const guardar = page.getByRole('button', { name: 'Guardar compra' }).element();
		expect(cancelar.getAttribute('type')).toBe('button');
		expect(cancelar.compareDocumentPosition(guardar) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
			Node.DOCUMENT_POSITION_FOLLOWING
		);

		await page.getByRole('button', { name: 'Cancelar' }).click();
		expect(alCancelar).toHaveBeenCalledOnce();
		expect(onGuardado).not.toHaveBeenCalled();
		expect(document.querySelector('.error')).toBeNull();
	});

	it('el volveratras cancela y lo marca como atendido', async () => {
		const alCancelar = vi.fn();
		render(FormularioDeCompra, { moneda, onGuardado: vi.fn(), onCancelado: alCancelar });

		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(true);
		expect(alCancelar).toHaveBeenCalledOnce();
	});

	it('sin onCancelado el volveratras no se cancela', () => {
		render(FormularioDeCompra, { moneda, onGuardado: vi.fn() });

		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(false);
	});

	it('con escucharAtras false el volveratras no se cancela', () => {
		const alCancelar = vi.fn();
		render(FormularioDeCompra, {
			moneda,
			onGuardado: vi.fn(),
			onCancelado: alCancelar,
			escucharAtras: false
		});

		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(false);
		expect(alCancelar).not.toHaveBeenCalled();
	});

	it('desmontado el volveratras no se cancela', async () => {
		const vista = render(FormularioDeCompra, {
			moneda,
			onGuardado: vi.fn(),
			onCancelado: vi.fn()
		});
		await vista.unmount();

		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(false);
	});

	it('al agregar un gasto suena agregado', async () => {
		render(FormularioDeCompra, { moneda, onGuardado: () => undefined });
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Agregar gasto' }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('agregado');
	});

	it('al quitar un gasto suena quitado', async () => {
		render(FormularioDeCompra, { moneda, onGuardado: () => undefined });
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Quitar el gasto sin concepto' }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('quitado');
	});

	it('acepta los valores con que empieza una compra y los entrega al guardar', async () => {
		const onGuardado = vi.fn();
		render(FormularioDeCompra, {
			moneda,
			ocultarNombre: true,
			cantidadInicial: 12,
			precioUnitarioInicial: 1750,
			gastosIniciales: [
				{ concepto: 'Pasaje', montoCentavos: 2000 },
				{ concepto: 'Gasolina', montoCentavos: 1000 }
			],
			onGuardado
		});

		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad de unidades' }))
			.toHaveValue('12');
		await expect
			.element(page.getByRole('textbox', { name: 'Precio pagado por cada unidad' }))
			.toHaveValue('17.5');
		await expect
			.element(page.getByRole('textbox', { name: 'Concepto' }).first())
			.toHaveValue('Pasaje');
		await expect.element(page.getByRole('textbox', { name: 'Monto' }).first()).toHaveValue('20');

		await page.getByRole('button', { name: 'Guardar compra' }).click();
		expect(onGuardado).toHaveBeenCalledWith({
			nombre: '',
			cantidad: 12,
			precioUnitarioCentavos: 1750,
			gastos: [
				{ concepto: 'Pasaje', montoCentavos: 2000 },
				{ concepto: 'Gasolina', montoCentavos: 1000 }
			]
		});
	});

	it('no pisa lo escrito si cambian los valores iniciales o la moneda', async () => {
		const vista = render(FormularioDeCompra, {
			moneda,
			ocultarNombre: true,
			cantidadInicial: 10,
			precioUnitarioInicial: 1500,
			gastosIniciales: [{ concepto: 'Pasaje', montoCentavos: 2000 }],
			onGuardado: () => undefined
		});
		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad de unidades' }))
			.toHaveValue('10');
		await page.getByRole('textbox', { name: 'Cantidad de unidades' }).fill('99');
		await page.getByRole('textbox', { name: 'Concepto' }).first().fill('Peaje');

		await vista.rerender({
			moneda: { codigo: 'USD', decimales: 2, multiploRedondeoCentavos: 50 },
			ocultarNombre: true,
			cantidadInicial: 20,
			precioUnitarioInicial: 2500,
			gastosIniciales: [{ concepto: 'Gasolina', montoCentavos: 1000 }],
			onGuardado: () => undefined
		});

		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad de unidades' }))
			.toHaveValue('99');
		await expect
			.element(page.getByRole('textbox', { name: 'Precio pagado por cada unidad' }))
			.toHaveValue('15');
		await expect
			.element(page.getByRole('textbox', { name: 'Concepto' }).first())
			.toHaveValue('Peaje');
	});

	it('con gastosIniciales vacío queda el renglón vacío de siempre', async () => {
		render(FormularioDeCompra, {
			moneda,
			ocultarNombre: true,
			cantidadInicial: 10,
			precioUnitarioInicial: 1500,
			gastosIniciales: [],
			onGuardado: () => undefined
		});

		await expect.element(page.getByRole('textbox', { name: 'Concepto' })).toHaveValue('');
		await expect.element(page.getByRole('textbox', { name: 'Monto' })).toHaveValue('');
		await expect
			.element(page.getByRole('button', { name: 'Quitar el gasto sin concepto' }))
			.toBeInTheDocument();
	});

	it('recupera todos los gastos agregados al volver y borra el borrador al guardar', async () => {
		const primera = render(FormularioDeCompra, {
			moneda,
			borrador: 'mercancia-nueva',
			onGuardado: () => undefined
		});
		expect(borradorDeMercancia()).toBeUndefined();
		await page.getByRole('textbox', { name: 'Nombre de la mercancía' }).fill('Platos');
		await page.getByRole('textbox', { name: 'Cantidad de unidades' }).fill('10');
		await page.getByRole('textbox', { name: 'Precio pagado por cada unidad' }).fill('15');
		await page.getByRole('textbox', { name: 'Concepto' }).first().fill('Pasaje');
		await page.getByRole('textbox', { name: 'Monto' }).first().fill('20');
		await page.getByRole('button', { name: 'Agregar gasto' }).click();
		await page.getByRole('textbox', { name: 'Concepto' }).nth(1).fill('Gasolina');
		await page.getByRole('textbox', { name: 'Monto' }).nth(1).fill('30');
		await expect.poll(() => borradorDeMercancia()).toBeDefined();
		await primera.unmount();

		const segunda = render(FormularioDeCompra, {
			moneda,
			borrador: 'mercancia-nueva',
			onGuardado: () => undefined
		});
		await expect
			.element(page.getByRole('textbox', { name: 'Nombre de la mercancía' }))
			.toHaveValue('Platos');
		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad de unidades' }))
			.toHaveValue('10');
		await expect
			.element(page.getByRole('textbox', { name: 'Precio pagado por cada unidad' }))
			.toHaveValue('15');
		await expect
			.element(page.getByRole('textbox', { name: 'Concepto' }).first())
			.toHaveValue('Pasaje');
		await expect.element(page.getByRole('textbox', { name: 'Monto' }).first()).toHaveValue('20');
		await expect
			.element(page.getByRole('textbox', { name: 'Concepto' }).nth(1))
			.toHaveValue('Gasolina');
		await expect.element(page.getByRole('textbox', { name: 'Monto' }).nth(1)).toHaveValue('30');
		await expect
			.element(page.getByText('Se recuperó lo que quedó sin guardar.'))
			.toBeInTheDocument();

		await page.getByRole('button', { name: 'Guardar compra' }).click();
		await expect.poll(() => borradorDeMercancia()).toBeUndefined();
		await expect.element(page.getByRole('textbox', { name: 'Concepto' })).toHaveValue('');
		await segunda.unmount();
	});

	it('al guardar una mercancía y escribir la segunda, la segunda se recupera al volver', async () => {
		const primera = render(FormularioDeCompra, {
			moneda,
			borrador: 'mercancia-nueva',
			onGuardado: () => undefined
		});
		await page.getByRole('textbox', { name: 'Nombre de la mercancía' }).fill('Platos');
		await page.getByRole('textbox', { name: 'Cantidad de unidades' }).fill('10');
		await page.getByRole('textbox', { name: 'Precio pagado por cada unidad' }).fill('15');
		await page.getByRole('button', { name: 'Guardar compra' }).click();
		await expect.poll(() => borradorDeMercancia()).toBeUndefined();

		await page.getByRole('textbox', { name: 'Nombre de la mercancía' }).fill('Vasos');
		await page.getByRole('textbox', { name: 'Cantidad de unidades' }).fill('20');
		await expect.poll(() => borradorDeMercancia()).toBeDefined();
		await primera.unmount();

		render(FormularioDeCompra, {
			moneda,
			borrador: 'mercancia-nueva',
			onGuardado: () => undefined
		});
		await expect
			.element(page.getByRole('textbox', { name: 'Nombre de la mercancía' }))
			.toHaveValue('Vasos');
		await expect
			.element(page.getByRole('textbox', { name: 'Cantidad de unidades' }))
			.toHaveValue('20');
	});
});
