import '../../app.css';
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { avisar, obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { sonido } from '$lib/sonido/sonido';
import AjustesDeMiga from './AjustesDeMiga.svelte';

const sincronizar = vi.hoisted(() => vi.fn(async () => undefined));

vi.mock('$lib/recordatorios/recordatorios', () => ({ sincronizarRecordatorios: sincronizar }));

beforeEach(() => {
	localStorage.clear();
	resetearAvisoVisible();
	sincronizar.mockClear();
});

afterEach(() => {
	vi.restoreAllMocks();
});

function interruptor(nombre: string) {
	return page.getByRole('switch', { name: nombre, exact: true });
}

function ordenDeControles(): (string | null | undefined)[] {
	return [
		...document.querySelectorAll('button[role="switch"], input[type="range"], h2, legend')
	].map((nodo) => nodo.getAttribute('aria-label') ?? nodo.textContent?.trim());
}

const cincoControles = [
	M.ajustes.miga.mostrar,
	M.ajustes.miga.sonidos,
	M.ajustes.miga.volumen,
	M.ajustes.miga.anunciarGestos,
	M.ajustes.miga.movimiento.leyenda
];

describe('AjustesDeMiga', () => {
	it('muestra los cinco controles en el orden pedido y ninguno más', async () => {
		render(AjustesDeMiga);

		expect(ordenDeControles()).toEqual(cincoControles);
		expect(document.querySelectorAll('h2')).toHaveLength(0);
		expect(document.querySelectorAll('fieldset')).toHaveLength(1);
		expect(document.querySelectorAll('button[role="switch"]')).toHaveLength(3);
		expect(document.querySelectorAll('input[type="range"]')).toHaveLength(1);
		expect(document.querySelectorAll('input[type="radio"]')).toHaveLength(3);
		await expect
			.element(page.getByRole('radio', { name: 'Sola', exact: true }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('radio', { name: 'Al tocarla', exact: true }))
			.toBeInTheDocument();
		await expect
			.element(page.getByRole('radio', { name: 'Quieta', exact: true }))
			.toBeInTheDocument();
		expect(document.getElementById('miga-movimiento-sola-descripcion')?.textContent).toBe(
			M.ajustes.miga.movimiento.solaDescripcion
		);
		expect(document.getElementById('miga-movimiento-toque-descripcion')?.textContent).toBe(
			M.ajustes.miga.movimiento.toqueDescripcion
		);
		expect(document.getElementById('miga-movimiento-quieta-descripcion')?.textContent).toBe(
			M.ajustes.miga.movimiento.quietaDescripcion
		);
		await expect
			.element(interruptor(M.ajustes.miga.mostrar))
			.toHaveAttribute('aria-checked', 'true');
		await expect
			.element(interruptor(M.ajustes.miga.sonidos))
			.toHaveAttribute('aria-checked', 'true');
		await expect
			.element(interruptor(M.ajustes.miga.anunciarGestos))
			.toHaveAttribute('aria-checked', 'true');
	});

	it('ignora las preferencias viejas guardadas', async () => {
		localStorage.setItem('miga-suena-al-tocar', '0');
		localStorage.setItem('miga-suena-en-espera', '1');
		localStorage.setItem('miga-suena-al-festejar', '0');
		localStorage.setItem('miga-cada-cuanto', 'seguido');
		render(AjustesDeMiga);

		expect(ordenDeControles()).toEqual(cincoControles);
		await expect
			.element(interruptor(M.ajustes.miga.sonidos))
			.toHaveAttribute('aria-checked', 'true');
		await expect
			.element(interruptor(M.ajustes.miga.anunciarGestos))
			.toHaveAttribute('aria-checked', 'true');
		await expect.element(page.getByRole('radio', { name: 'Sola', exact: true })).toBeChecked();
		expect(document.querySelectorAll('input[type="radio"]')).toHaveLength(3);
	});

	it('las animaciones no se eligen en Miga', async () => {
		render(AjustesDeMiga);

		expect(ordenDeControles()).toEqual(cincoControles);
		expect(document.querySelectorAll('input[type="radio"]')).toHaveLength(3);
		await expect
			.element(page.getByRole('radio', { name: 'Desactivadas', exact: true }))
			.not.toBeInTheDocument();
		expect(localStorage.getItem(AJUSTES.animaciones.clave)).toBeNull();
	});

	it('lee los ajustes guardados al montar', async () => {
		localStorage.setItem(AJUSTES.miga.sonidos.clave, '0');
		localStorage.setItem(AJUSTES.miga.volumen.clave, '0.4');
		localStorage.setItem(AJUSTES.miga.movimiento.clave, 'quieta');
		render(AjustesDeMiga);

		await expect
			.element(interruptor(M.ajustes.miga.sonidos))
			.toHaveAttribute('aria-checked', 'false');
		const entrada = document.querySelector('input[type="range"]') as HTMLInputElement;
		expect(entrada.getAttribute('aria-valuetext')).toBe('40 %');
		await expect.element(page.getByRole('radio', { name: 'Quieta', exact: true })).toBeChecked();
	});

	it('al encender Sonidos de Miga guarda 1 y suena la muestra mascota', async () => {
		localStorage.setItem(AJUSTES.miga.sonidos.clave, '0');
		const reproducir = vi.spyOn(sonido, 'muestra');
		render(AjustesDeMiga);

		await interruptor(M.ajustes.miga.sonidos).click();

		expect(localStorage.getItem(AJUSTES.miga.sonidos.clave)).toBe('1');
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('mascota');
		expect(obtenerAvisoVisible()).toBeNull();
	});

	it('al apagar Sonidos de Miga guarda 0, no suena y no anuncia', async () => {
		const reproducir = vi.spyOn(sonido, 'muestra');
		render(AjustesDeMiga);

		await interruptor(M.ajustes.miga.sonidos).click();

		expect(localStorage.getItem(AJUSTES.miga.sonidos.clave)).toBe('0');
		expect(reproducir).not.toHaveBeenCalled();
		expect(obtenerAvisoVisible()).toBeNull();
	});

	it('al cambiar Anunciar sus gestos guarda el valor sin sonar ni anunciar', async () => {
		const reproducir = vi.spyOn(sonido, 'muestra');
		render(AjustesDeMiga);

		await interruptor(M.ajustes.miga.anunciarGestos).click();
		expect(localStorage.getItem(AJUSTES.miga.anunciarGestos.clave)).toBe('0');
		expect(reproducir).not.toHaveBeenCalled();
		expect(obtenerAvisoVisible()).toBeNull();

		await interruptor(M.ajustes.miga.anunciarGestos).click();
		expect(localStorage.getItem(AJUSTES.miga.anunciarGestos.clave)).toBe('1');
		expect(reproducir).not.toHaveBeenCalled();
	});

	it('al soltar el volumen guarda el nivel y suena la muestra mascota', async () => {
		const reproducir = vi.spyOn(sonido, 'muestra');
		render(AjustesDeMiga);

		const entrada = document.querySelector('input[type="range"]') as HTMLInputElement;
		entrada.value = '60';
		entrada.dispatchEvent(new Event('input', { bubbles: true }));
		expect(reproducir).not.toHaveBeenCalled();
		entrada.dispatchEvent(new Event('change', { bubbles: true }));

		expect(localStorage.getItem(AJUSTES.miga.volumen.clave)).toBe('0.6');
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('mascota');
	});

	it('elegir Quieta guarda quieta, anuncia el movimiento y suena ajuste', async () => {
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(AjustesDeMiga);

		await page.getByRole('radio', { name: 'Quieta', exact: true }).click();

		expect(localStorage.getItem(AJUSTES.miga.movimiento.clave)).toBe('quieta');
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.ajustes.miga.movimientoElegido('Quieta'));
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('ajuste');
	});

	it('agrupa mostrar en un bloque, sonidos y volumen en otro y anunciar en el suyo', () => {
		render(AjustesDeMiga);

		for (const nodo of document.querySelectorAll('button[role="switch"], input[type="range"]')) {
			expect(
				nodo.closest('.bloque'),
				`${nodo.getAttribute('aria-label')} debe estar dentro de un bloque`
			).not.toBeNull();
		}
		const bloques = [...document.querySelectorAll('.ajustes .bloque')];
		expect(bloques).toHaveLength(3);
		const controlesDe = (bloque: Element) =>
			[...bloque.querySelectorAll('button[role="switch"], input[type="range"]')].map(
				(nodo) => nodo.getAttribute('aria-label') ?? nodo.textContent?.trim()
			);
		expect(controlesDe(bloques[0])).toEqual([M.ajustes.miga.mostrar]);
		expect(controlesDe(bloques[1])).toEqual([M.ajustes.miga.sonidos, M.ajustes.miga.volumen]);
		expect(controlesDe(bloques[2])).toEqual([M.ajustes.miga.anunciarGestos]);
	});

	it('el bloque de sonidos separa sus filas con una línea de 1 px', () => {
		render(AjustesDeMiga);

		const bloque = document.querySelectorAll('.ajustes .bloque')[1];
		const interruptores = bloque.querySelectorAll('button[role="switch"]');
		expect(interruptores).toHaveLength(1);
		expect(getComputedStyle(interruptores[0]).borderTopWidth).toBe('0px');
		const entrada = bloque.querySelector('input[type="range"]') as HTMLElement;
		expect(getComputedStyle(entrada.closest('.ajuste') as HTMLElement).borderTopWidth).toBe('1px');
	});

	it('en alto contraste el bloque lleva un borde de 2 px y las filas solo la línea entre ellas', () => {
		const raiz = document.documentElement;
		raiz.dataset.tema = 'contraste';
		try {
			render(AjustesDeMiga);

			const bloque = document.querySelectorAll('.ajustes .bloque')[1];
			const interruptor = bloque.querySelector('button[role="switch"]') as HTMLElement;
			expect(getComputedStyle(interruptor).borderLeftWidth).toBe('0px');
			expect(getComputedStyle(interruptor).borderTopWidth).toBe('0px');
			const entrada = bloque.querySelector('input[type="range"]') as HTMLElement;
			const fila = entrada.closest('.ajuste') as HTMLElement;
			expect(getComputedStyle(fila).borderTopWidth).toBe('2px');
			expect(getComputedStyle(fila).borderLeftWidth).toBe('0px');
			expect(getComputedStyle(bloque).borderTopWidth).toBe('2px');
		} finally {
			delete raiz.dataset.tema;
		}
	});

	it('al desactivar Mostrar a Miga guarda 0, avisa una vez, mantiene el foco y quita los demás controles', async () => {
		avisar('prueba');
		const idAntes = obtenerAvisoVisible()?.id ?? 0;
		resetearAvisoVisible();
		const muestra = vi.spyOn(sonido, 'muestra');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(AjustesDeMiga);
		const interruptorMostrar = interruptor(M.ajustes.miga.mostrar);

		await interruptorMostrar.click();

		expect(localStorage.getItem(AJUSTES.miga.mostrar.clave)).toBe('0');
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.ajustes.miga.avisoNoSeMuestra);
		expect(obtenerAvisoVisible()?.id).toBe(idAntes + 1);
		expect(document.activeElement).toBe(interruptorMostrar.element());
		expect(ordenDeControles()).toEqual([M.ajustes.miga.mostrar]);
		expect(muestra).not.toHaveBeenCalled();
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('ajuste');
	});

	it('al activarla otra vez conserva las demás claves y suena mascota si sus sonidos están activados', async () => {
		localStorage.setItem(AJUSTES.miga.mostrar.clave, '0');
		localStorage.setItem(AJUSTES.miga.sonidos.clave, '1');
		localStorage.setItem(AJUSTES.miga.volumen.clave, '0.4');
		localStorage.setItem(AJUSTES.miga.anunciarGestos.clave, '0');
		localStorage.setItem(AJUSTES.miga.movimiento.clave, 'quieta');
		const muestra = vi.spyOn(sonido, 'muestra');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(AjustesDeMiga);
		expect(ordenDeControles()).toEqual([M.ajustes.miga.mostrar]);

		await interruptor(M.ajustes.miga.mostrar).click();

		expect(localStorage.getItem(AJUSTES.miga.mostrar.clave)).toBe('1');
		expect(obtenerAvisoVisible()?.mensaje).toBe(M.ajustes.miga.avisoSeMuestra);
		expect(muestra).toHaveBeenCalledExactlyOnceWith('mascota');
		expect(reproducir).not.toHaveBeenCalled();
		expect(ordenDeControles()).toEqual(cincoControles);
		expect(localStorage.getItem(AJUSTES.miga.sonidos.clave)).toBe('1');
		expect(localStorage.getItem(AJUSTES.miga.volumen.clave)).toBe('0.4');
		expect(localStorage.getItem(AJUSTES.miga.anunciarGestos.clave)).toBe('0');
		expect(localStorage.getItem(AJUSTES.miga.movimiento.clave)).toBe('quieta');
	});

	it('al activarla con Sonidos de Miga apagados no suena la muestra y suena ajuste', async () => {
		localStorage.setItem(AJUSTES.miga.mostrar.clave, '0');
		localStorage.setItem(AJUSTES.miga.sonidos.clave, '0');
		const muestra = vi.spyOn(sonido, 'muestra');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		render(AjustesDeMiga);

		await interruptor(M.ajustes.miga.mostrar).click();

		expect(muestra).not.toHaveBeenCalled();
		expect(reproducir).toHaveBeenCalledExactlyOnceWith('ajuste');
	});

	it('al poner o quitar a Miga vuelve a programar los recordatorios', async () => {
		render(AjustesDeMiga);

		await interruptor(M.ajustes.miga.mostrar).click();
		expect(sincronizar).toHaveBeenCalledOnce();
		await interruptor(M.ajustes.miga.mostrar).click();
		expect(sincronizar).toHaveBeenCalledTimes(2);
	});

	it('no tiene violaciones de accesibilidad', async () => {
		const vista = render(AjustesDeMiga);
		expect((await axe.run(document.querySelector('.ajustes') as HTMLElement)).violations).toEqual(
			[]
		);
		await vista.unmount();

		localStorage.setItem(AJUSTES.miga.mostrar.clave, '0');
		render(AjustesDeMiga);
		expect((await axe.run(document.querySelector('.ajustes') as HTMLElement)).violations).toEqual(
			[]
		);
	});

	it('con la letra al 200 % no se sale de un contenedor de 400 px', () => {
		const raiz = document.documentElement;
		const letraAnterior = raiz.style.fontSize;
		try {
			raiz.style.fontSize = '200%';
			const vista = render(AjustesDeMiga);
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
});
