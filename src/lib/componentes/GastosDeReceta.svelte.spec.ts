import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import type { Moneda } from '$lib/dominio/tipos';
import { sonido } from '$lib/sonido/sonido';
import GastosDeReceta, { type GastoVisible } from './GastosDeReceta.svelte';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
const gastos: GastoVisible[] = [
	{ id: 'pasaje', concepto: 'Pasaje', montoCentavos: 2000, cada: 'tanda' },
	{ id: 'gas', concepto: 'Gas', montoCentavos: 3000, cada: 'tanda' }
];

function base(extra: Record<string, unknown> = {}) {
	return {
		gastos,
		moneda,
		onAgregar: vi.fn(),
		onQuitar: vi.fn(),
		onCambiar: vi.fn(),
		alFallar: vi.fn(),
		...extra
	};
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe('GastosDeReceta', () => {
	it('agrega un gasto, vacia los campos y devuelve el foco a Concepto', async () => {
		const alAgregar = vi.fn();
		render(GastosDeReceta, { gastos: [], moneda, onAgregar: alAgregar, onQuitar: vi.fn() });
		await page.getByRole('textbox', { name: 'Concepto' }).fill('Pasaje');
		await page.getByRole('textbox', { name: 'Monto' }).fill('20');
		await page.getByRole('button', { name: 'Agregar extra' }).click();

		expect(alAgregar).toHaveBeenCalledWith('Pasaje', 2000, 'tanda');
		expect(document.getElementById('gasto-concepto')).toHaveValue('');
		expect(document.getElementById('gasto-monto')).toHaveValue('');
		expect(document.activeElement).toBe(document.getElementById('gasto-concepto'));
	});

	it('pide el concepto con foco y aria-invalid si esta vacio', async () => {
		const alAgregar = vi.fn();
		render(GastosDeReceta, { gastos: [], moneda, onAgregar: alAgregar, onQuitar: vi.fn() });
		await page.getByRole('textbox', { name: 'Monto' }).fill('20');
		await page.getByRole('button', { name: 'Agregar extra' }).click();

		await expect.element(page.getByText('Escribe el concepto del gasto')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Concepto')).toHaveAttribute('aria-invalid', 'true');
		expect(document.activeElement).toBe(document.getElementById('gasto-concepto'));
		expect(alAgregar).not.toHaveBeenCalled();
	});

	it('pide un monto mayor que cero si no es un numero', async () => {
		const alAgregar = vi.fn();
		render(GastosDeReceta, { gastos: [], moneda, onAgregar: alAgregar, onQuitar: vi.fn() });
		await page.getByRole('textbox', { name: 'Concepto' }).fill('Pasaje');
		await page.getByRole('textbox', { name: 'Monto' }).fill('veinte');
		await page.getByRole('button', { name: 'Agregar extra' }).click();

		await expect.element(page.getByText('Escribe un monto mayor que cero')).toBeInTheDocument();
		await expect.element(page.getByLabelText('Monto')).toHaveAttribute('aria-invalid', 'true');
		expect(document.activeElement).toBe(document.getElementById('gasto-monto'));
		expect(alAgregar).not.toHaveBeenCalled();
	});

	it('pide un monto mayor que cero si es cero', async () => {
		const alAgregar = vi.fn();
		render(GastosDeReceta, { gastos: [], moneda, onAgregar: alAgregar, onQuitar: vi.fn() });
		await page.getByRole('textbox', { name: 'Concepto' }).fill('Pasaje');
		await page.getByRole('textbox', { name: 'Monto' }).fill('0');
		await page.getByRole('button', { name: 'Agregar extra' }).click();

		await expect.element(page.getByText('Escribe un monto mayor que cero')).toBeInTheDocument();
		expect(document.activeElement).toBe(document.getElementById('gasto-monto'));
		expect(alAgregar).not.toHaveBeenCalled();
	});

	it('nombra cada boton de quitar con su gasto al abrir el renglón', async () => {
		const alQuitar = vi.fn();
		render(GastosDeReceta, { gastos, moneda, onAgregar: vi.fn(), onQuitar: alQuitar });
		const fila = page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' });
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().querySelector('.principal')?.textContent).toBe('Pasaje');
		expect(fila.element().querySelector('.importe')?.textContent).toBe('$20.00');
		expect(fila.element().querySelector('.nota')?.textContent).toBe('por tanda');
		await fila.click();
		await page.getByRole('button', { name: 'Quitar el extra Pasaje' }).click();
		expect(alQuitar).toHaveBeenCalledWith('pasaje');
	});

	it('dice que no hay extras y no tiene violaciones con la lista vacia', async () => {
		render(GastosDeReceta, { gastos: [], moneda, onAgregar: vi.fn(), onQuitar: vi.fn() });
		await expect
			.element(page.getByRole('heading', { level: 2, name: 'Solo de esta receta' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByText('Los extras de esta receta se cuentan por tanda o por pieza.'))
			.toBeInTheDocument();
		await expect.element(page.getByText('Ninguno agregado.')).toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('no tiene violaciones con gastos', async () => {
		render(GastosDeReceta, { gastos, moneda, onAgregar: vi.fn(), onQuitar: vi.fn() });
		await expect
			.element(page.getByRole('button', { name: 'Gas, $30.00 por tanda' }))
			.toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('deja la misma distancia entre etiqueta y campo en el primer campo y en CampoNumerico', () => {
		render(GastosDeReceta, { gastos: [], moneda, onAgregar: vi.fn(), onQuitar: vi.fn() });
		const distancia = (etiqueta: Element, campo: Element) =>
			campo.getBoundingClientRect().top - etiqueta.getBoundingClientRect().bottom;
		const primero = distancia(
			document.querySelector('label[for="gasto-concepto"]')!,
			document.getElementById('gasto-concepto')!
		);
		const numerico = distancia(
			document.querySelector('label[for="gasto-monto"]')!,
			document.getElementById('gasto-monto')!
		);
		expect(Math.abs(primero - numerico)).toBeLessThan(1);
		const formulario = document.querySelector('form')!;
		expect(getComputedStyle(formulario).rowGap).toBe('16px');
	});

	it('muestra el grupo con sus dos radios y tanda marcada', async () => {
		render(GastosDeReceta, { gastos: [], moneda, onAgregar: vi.fn(), onQuitar: vi.fn() });
		await expect.element(page.getByText('Se cuenta', { exact: true })).toBeInTheDocument();
		await expect
			.element(page.getByRole('radio', { name: 'Una vez por tanda' }))
			.toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Por cada pieza' })).toBeInTheDocument();
		await expect.element(page.getByRole('radio', { name: 'Una vez por tanda' })).toBeChecked();
		await expect.element(page.getByRole('radio', { name: 'Por cada pieza' })).not.toBeChecked();
	});

	it('elegir pieza y agregar llama a onAgregar con pieza', async () => {
		const alAgregar = vi.fn();
		render(GastosDeReceta, { gastos: [], moneda, onAgregar: alAgregar, onQuitar: vi.fn() });
		await page.getByRole('textbox', { name: 'Concepto' }).fill('Bolsita');
		await page.getByRole('textbox', { name: 'Monto' }).fill('3');
		await page.getByRole('radio', { name: 'Por cada pieza' }).click();
		await page.getByRole('button', { name: 'Agregar extra' }).click();

		expect(alAgregar).toHaveBeenCalledWith('Bolsita', 300, 'pieza');
	});

	it('despues de agregar vuelve a tanda', async () => {
		const alAgregar = vi.fn();
		render(GastosDeReceta, { gastos: [], moneda, onAgregar: alAgregar, onQuitar: vi.fn() });
		await page.getByRole('textbox', { name: 'Concepto' }).fill('Bolsita');
		await page.getByRole('textbox', { name: 'Monto' }).fill('3');
		await page.getByRole('radio', { name: 'Por cada pieza' }).click();
		await page.getByRole('button', { name: 'Agregar extra' }).click();

		expect(alAgregar).toHaveBeenCalledWith('Bolsita', 300, 'pieza');
		await expect.element(page.getByRole('radio', { name: 'Una vez por tanda' })).toBeChecked();
	});

	it('la lista dice el modo de cada gasto', async () => {
		render(GastosDeReceta, {
			gastos: [
				{ id: 'gas', concepto: 'Gas', montoCentavos: 2000, cada: 'tanda' },
				{ id: 'bolsita', concepto: 'Bolsita', montoCentavos: 300, cada: 'pieza' }
			],
			moneda,
			onAgregar: vi.fn(),
			onQuitar: vi.fn()
		});
		await expect
			.element(page.getByRole('button', { name: 'Gas, $20.00 por tanda' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Bolsita, $3.00 por pieza' }))
			.toBeInTheDocument();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('cada renglón es un botón con el texto de su gasto', async () => {
		render(GastosDeReceta, base());
		await expect
			.element(page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('button', { name: 'Gas, $30.00 por tanda' }))
			.toBeInTheDocument();
	});

	it('abrir el renglón muestra concepto, monto y opciones con el foco en Concepto', async () => {
		render(GastosDeReceta, base());
		const renglon = page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' });
		await renglon.click();

		await expect.element(renglon).toHaveAttribute('aria-expanded', 'true');
		await expect.element(page.getByLabelText('Concepto').first()).toHaveValue('Pasaje');
		await expect.element(page.getByLabelText('Monto').first()).toHaveValue('20');
		await expect
			.element(page.getByRole('radio', { name: 'Una vez por tanda' }).first())
			.toBeChecked();
		expect(document.activeElement).toBe(document.getElementById('gasto-concepto-pasaje'));
		const botones = [...document.querySelectorAll('li form button')].map((boton) =>
			boton.textContent?.trim()
		);
		expect(botones).toEqual(['Cancelar', 'Guardar cambios']);
	});

	it('un gasto viejo sin cada se abre como tanda', async () => {
		render(
			GastosDeReceta,
			base({ gastos: [{ id: 'viejo', concepto: 'Gas', montoCentavos: 1500 }] })
		);
		await page.getByRole('button', { name: 'Gas, $15.00 por tanda' }).click();
		await expect
			.element(page.getByRole('radio', { name: 'Una vez por tanda' }).first())
			.toBeChecked();
	});

	it('guarda concepto, monto y modo nuevos y devuelve el foco al renglón', async () => {
		const onCambiar = vi.fn().mockResolvedValue(undefined);
		render(GastosDeReceta, base({ onCambiar }));
		const renglon = page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' });
		await renglon.click();
		await page.getByLabelText('Concepto').first().fill('Pasaje ida y vuelta');
		await page.getByLabelText('Monto').first().fill('25');
		await page.getByRole('radio', { name: 'Por cada pieza' }).first().click();
		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await expect.poll(() => onCambiar.mock.calls.length).toBe(1);
		expect(onCambiar).toHaveBeenCalledWith('pasaje', 'Pasaje ida y vuelta', 2500, 'pieza');
		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(renglon.element());
	});

	it('Cancelar cierra sin guardar y devuelve el foco al renglón', async () => {
		const onCambiar = vi.fn();
		render(GastosDeReceta, base({ onCambiar }));
		const renglon = page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' });
		await renglon.click();
		await page.getByLabelText('Monto').first().fill('999');
		await page.getByRole('button', { name: 'Cancelar' }).click();

		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(onCambiar).not.toHaveBeenCalled();
		expect(document.activeElement).toBe(renglon.element());
	});

	it('con un renglón abierto el volveratras cancela y sin formulario no se atiende', async () => {
		render(GastosDeReceta, base());
		const renglon = page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' });
		await renglon.click();
		const evento = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(evento);
		expect(evento.defaultPrevented).toBe(true);
		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(document.activeElement).toBe(renglon.element());

		const cerrado = new CustomEvent('volveratras', { cancelable: true });
		window.dispatchEvent(cerrado);
		expect(cerrado.defaultPrevented).toBe(false);
	});

	it('con dato inválido marca el campo, avisa y lleva el foco sin deshabilitar Guardar', async () => {
		const onCambiar = vi.fn();
		const alFallar = vi.fn();
		render(GastosDeReceta, base({ onCambiar, alFallar }));
		await page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' }).click();
		const guardar = page.getByRole('button', { name: 'Guardar cambios' });
		await expect.element(guardar).not.toBeDisabled();

		await page.getByLabelText('Concepto').first().fill('');
		await guardar.click();
		await expect.element(page.getByText('Escribe el concepto del gasto')).toBeInTheDocument();
		const concepto = document.getElementById('gasto-concepto-pasaje')!;
		expect(concepto.getAttribute('aria-invalid')).toBe('true');
		expect(concepto.getAttribute('aria-describedby')).toBe('gasto-concepto-pasaje-error');
		expect(document.activeElement).toBe(concepto);

		await page.getByLabelText('Concepto').first().fill('Pasaje');
		await page.getByLabelText('Monto').first().fill('0');
		await guardar.click();
		await expect.element(page.getByText('Escribe un monto mayor que cero')).toBeInTheDocument();
		const monto = document.getElementById('gasto-monto-pasaje')!;
		expect(monto.getAttribute('aria-invalid')).toBe('true');
		expect(monto.getAttribute('aria-describedby')).toBe('gasto-monto-pasaje-error');
		expect(document.activeElement).toBe(monto);
		expect(onCambiar).not.toHaveBeenCalled();
		expect(alFallar).toHaveBeenCalledTimes(2);
	});

	it('solo abre un formulario a la vez y no tiene violaciones de axe', async () => {
		render(GastosDeReceta, base());
		await page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' }).click();
		await page.getByRole('button', { name: 'Gas, $30.00 por tanda' }).click();

		expect(document.querySelectorAll('li form')).toHaveLength(1);
		await expect.element(page.getByLabelText('Concepto').first()).toHaveValue('Gas');
		expect(document.activeElement).toBe(document.getElementById('gasto-concepto-gas'));
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('al abrir un renglón suena abrir', async () => {
		render(GastosDeReceta, base());
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('abrir');
	});

	it('al cancelar un cambio con el botón suena cancelar', async () => {
		render(GastosDeReceta, base());
		await page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' }).click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Cancelar' }).click();

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('al cancelar un cambio con el atrás suena cancelar', async () => {
		render(GastosDeReceta, base());
		await page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' }).click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		window.dispatchEvent(new CustomEvent('volveratras', { cancelable: true }));

		await expect.poll(() => reproducir.mock.calls.length).toBe(1);
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('cancelar');
	});

	it('al guardar un cambio no suena abrir ni cancelar', async () => {
		render(GastosDeReceta, base());
		const renglon = page.getByRole('button', { name: 'Pasaje, $20.00 por tanda' });
		await renglon.click();
		const reproducir = vi.spyOn(sonido, 'reproducir');

		await page.getByRole('button', { name: 'Guardar cambios' }).click();

		await expect.element(renglon).toHaveAttribute('aria-expanded', 'false');
		expect(reproducir).not.toHaveBeenCalledWith('abrir');
		expect(reproducir).not.toHaveBeenCalledWith('cancelar');
	});
});
