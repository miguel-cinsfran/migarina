import '../../app.css';
import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import type { Recordatorios } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import SeleccionDeRecordatorios from './SeleccionDeRecordatorios.svelte';

const apagados: Recordatorios = { entregas: false, cobros: false, respaldo: false };

const opciones = [
	{
		clave: 'entregas',
		nombre: M.recordatorios.entregasTitulo,
		detalle: M.recordatorios.entregasDetalle('ambos', '09:00')
	},
	{
		clave: 'cobros',
		nombre: M.recordatorios.cobrosTitulo,
		detalle: M.recordatorios.cobrosDetalle(1, '10:00')
	},
	{
		clave: 'respaldo',
		nombre: M.recordatorios.respaldoTitulo,
		detalle: M.recordatorios.respaldoDetalle('10:00')
	}
] as const;

function propiedades(recordatorios: Recordatorios = apagados) {
	return { recordatorios, onCambiar: vi.fn() };
}

beforeEach(() => {
	localStorage.clear();
	resetearAvisoVisible();
});

describe('SeleccionDeRecordatorios', () => {
	it('muestra tres interruptores con su nombre, estado y detalle', async () => {
		const estados: Recordatorios = { entregas: true, cobros: false, respaldo: true };
		render(SeleccionDeRecordatorios, propiedades(estados));

		for (const opcion of opciones) {
			const interruptor = page.getByRole('switch', { name: opcion.nombre, exact: true });
			await expect.element(interruptor).toBeInTheDocument();
			expect(interruptor.element().getAttribute('aria-checked')).toBe(
				String(estados[opcion.clave])
			);
			await expect.element(interruptor).toHaveAccessibleDescription(opcion.detalle);
		}
	});

	it('un toque llama a onCambiar con el cambio de la clave', async () => {
		const props = propiedades({ entregas: true, cobros: false, respaldo: false });
		render(SeleccionDeRecordatorios, props);

		await page.getByRole('switch', { name: M.recordatorios.entregasTitulo, exact: true }).click();
		expect(props.onCambiar).toHaveBeenCalledWith({ entregas: false });
		await page.getByRole('switch', { name: M.recordatorios.cobrosTitulo, exact: true }).click();
		expect(props.onCambiar).toHaveBeenCalledWith({ cobros: true });
		await page.getByRole('switch', { name: M.recordatorios.respaldoTitulo, exact: true }).click();
		expect(props.onCambiar).toHaveBeenCalledWith({ respaldo: true });
		expect(props.onCambiar).toHaveBeenCalledTimes(3);
	});

	it('no lleva región viva propia', () => {
		render(SeleccionDeRecordatorios, propiedades());
		expect(document.querySelector('[aria-live]')).toBeNull();
	});

	it('da a los interruptores un área de toque de 44 píxeles', () => {
		render(SeleccionDeRecordatorios, propiedades());
		for (const opcion of opciones) {
			const rect = page
				.getByRole('switch', { name: opcion.nombre, exact: true })
				.element()
				.getBoundingClientRect();
			expect(rect.height).toBeGreaterThanOrEqual(44);
			expect(rect.width).toBeGreaterThanOrEqual(300);
		}
	});

	it('agrupa los tres interruptores en el mismo bloque', () => {
		render(SeleccionDeRecordatorios, propiedades());

		const bloques = new Set(
			opciones.map((opcion) =>
				page.getByRole('switch', { name: opcion.nombre, exact: true }).element().closest('.bloque')
			)
		);
		expect(bloques.size).toBe(1);
		expect([...bloques][0]).not.toBeNull();
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(SeleccionDeRecordatorios, propiedades());
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('con la letra al 200 % no se sale de un contenedor de 400 px', () => {
		const raiz = document.documentElement;
		const letraAnterior = raiz.style.fontSize;
		try {
			raiz.style.fontSize = '200%';
			const vista = render(SeleccionDeRecordatorios, propiedades());
			vista.container.style.width = '400px';
			const bordeDerecho = vista.container.getBoundingClientRect().right;
			for (const elemento of vista.container.querySelectorAll('*')) {
				expect(elemento.getBoundingClientRect().right).toBeLessThanOrEqual(bordeDerecho);
			}
			const izquierda = vista.container.querySelector('.izquierda') as HTMLElement;
			const derecha = vista.container.querySelector('.derecha') as HTMLElement;
			expect(derecha.getBoundingClientRect().top).toBeGreaterThanOrEqual(
				izquierda.getBoundingClientRect().bottom
			);
		} finally {
			raiz.style.fontSize = letraAnterior;
		}
	});

	it('muestra las opciones debajo de cada interruptor encendido y sin mover el foco', async () => {
		const vista = render(SeleccionDeRecordatorios, propiedades());
		expect(document.getElementById('hora-entregas')).toBeNull();
		expect(document.getElementById('dia-cobros')).toBeNull();
		expect(document.getElementById('hora-respaldo')).toBeNull();
		expect(document.getElementById('sonido-recordatorios-agudos')).toBeNull();

		const interruptor = page.getByRole('switch', {
			name: M.recordatorios.entregasTitulo,
			exact: true
		});
		await interruptor.click();
		await vista.rerender(propiedades({ entregas: true, cobros: true, respaldo: true }));

		expect(document.activeElement).toBe(interruptor.element());
		const switches = [...document.querySelectorAll('button[role="switch"]')];
		const horaEntregas = document.getElementById('hora-entregas') as HTMLElement;
		const diasEntregas = [...document.querySelectorAll('legend')].find(
			(legend) => legend.textContent === M.recordatorios.diasEntregasLeyenda
		) as HTMLElement;
		const diaCobros = document.getElementById('dia-cobros') as HTMLElement;
		const horaCobros = document.getElementById('hora-cobros') as HTMLElement;
		const horaRespaldo = document.getElementById('hora-respaldo') as HTMLElement;
		const sonido = [...document.querySelectorAll('legend')].find(
			(legend) => legend.textContent === M.recordatorios.sonidoLeyenda
		) as HTMLElement;
		const despues = (antes: Element, siguiente: Element) =>
			Boolean(antes.compareDocumentPosition(siguiente) & Node.DOCUMENT_POSITION_FOLLOWING);
		expect(despues(switches[0], horaEntregas)).toBe(true);
		expect(despues(horaEntregas, diasEntregas)).toBe(true);
		expect(despues(diasEntregas, switches[1])).toBe(true);
		expect(despues(switches[1], diaCobros)).toBe(true);
		expect(despues(diaCobros, horaCobros)).toBe(true);
		expect(despues(horaCobros, switches[2])).toBe(true);
		expect(despues(switches[2], horaRespaldo)).toBe(true);
		expect(despues(horaRespaldo, sonido)).toBe(true);
	});

	it('ofrece los días, las horas y los cuatro sonidos con etiqueta y 44 píxeles', async () => {
		render(SeleccionDeRecordatorios, propiedades({ entregas: true, cobros: true, respaldo: true }));

		await expect
			.element(page.getByLabelText(M.recordatorios.horaEntregasEtiqueta, { exact: true }))
			.toBeInTheDocument();
		await expect
			.element(page.getByLabelText(M.recordatorios.horaCobrosEtiqueta, { exact: true }))
			.toBeInTheDocument();
		await expect
			.element(page.getByLabelText(M.recordatorios.horaRespaldoEtiqueta, { exact: true }))
			.toBeInTheDocument();
		for (const nombre of [
			M.recordatorios.antesEtiqueta,
			M.recordatorios.mismoEtiqueta,
			M.recordatorios.ambosEtiqueta,
			M.recordatorios.sonido.agudosEtiqueta,
			M.recordatorios.sonido.largoEtiqueta,
			M.recordatorios.sonido.cercaEtiqueta,
			M.recordatorios.sonido.telefonoEtiqueta
		]) {
			await expect
				.element(page.getByRole('radio', { name: nombre, exact: true }))
				.toBeInTheDocument();
		}
		const diaCobros = page
			.getByLabelText(M.recordatorios.diaCobrosLeyenda, { exact: true })
			.element() as HTMLSelectElement;
		expect(diaCobros.tagName).toBe('SELECT');
		expect(diaCobros.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
		expect([...diaCobros.options].map((opcion) => opcion.textContent)).toEqual(
			M.recordatorios.diasDeLaSemana.map((dia) => dia.etiqueta)
		);
		expect([...diaCobros.options].map((opcion) => opcion.value)).toEqual(
			M.recordatorios.diasDeLaSemana.map((dia) => String(dia.valor))
		);
		expect(diaCobros.value).toBe('1');
		const etiqueta = document.getElementById('dia-cobros-etiqueta');
		expect(etiqueta?.getAttribute('for')).toBe('dia-cobros');
		expect(etiqueta?.getAttribute('aria-hidden')).toBe('true');
		expect(diaCobros.getAttribute('aria-labelledby')).toBe('dia-cobros-etiqueta');
		expect(document.querySelectorAll('input[type="radio"][name="dia-cobros"]')).toHaveLength(0);
		for (const campo of document.querySelectorAll('input[type="time"]')) {
			expect(campo.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
		}
		for (const opcion of document.querySelectorAll('.opcion .etiqueta')) {
			expect(opcion.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
		}
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('al elegir una opción llama a onCambiar con el campo correspondiente', async () => {
		const props = propiedades({ entregas: true, cobros: true, respaldo: true });
		render(SeleccionDeRecordatorios, props);

		const horaEntregas = page
			.getByLabelText(M.recordatorios.horaEntregasEtiqueta, { exact: true })
			.element() as HTMLInputElement;
		horaEntregas.value = '08:30';
		horaEntregas.dispatchEvent(new Event('change', { bubbles: true }));
		expect(props.onCambiar).toHaveBeenCalledWith({ horaEntregas: '08:30' });

		await page.getByRole('radio', { name: M.recordatorios.antesEtiqueta, exact: true }).click();
		expect(props.onCambiar).toHaveBeenCalledWith({ diasEntregas: 'antes' });

		const diaCobros = page
			.getByLabelText(M.recordatorios.diaCobrosLeyenda, { exact: true })
			.element() as HTMLSelectElement;
		diaCobros.value = '5';
		diaCobros.dispatchEvent(new Event('change', { bubbles: true }));
		expect(props.onCambiar).toHaveBeenCalledWith({ diaCobros: 5 });

		await page
			.getByRole('radio', { name: M.recordatorios.sonido.largoEtiqueta, exact: true })
			.click();
		expect(props.onCambiar).toHaveBeenCalledWith({ sonido: 'largo' });
	});

	it('sin Miga no ofrece el grupo de sonido', () => {
		localStorage.setItem('mostrar-miga', '0');
		render(SeleccionDeRecordatorios, propiedades({ entregas: true, cobros: true, respaldo: true }));

		expect(document.getElementById('sonido-recordatorios-agudos')).toBeNull();
		expect(
			[...document.querySelectorAll('legend')].some(
				(legend) => legend.textContent === M.recordatorios.sonidoLeyenda
			)
		).toBe(false);
	});
});
