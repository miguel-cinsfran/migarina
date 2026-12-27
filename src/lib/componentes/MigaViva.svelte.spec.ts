import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { tick } from 'svelte';
import axe from 'axe-core';
import { avisar, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { ENTRADA_MS } from '$lib/dominio/miga';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { escenaDePedidos, escenaDeRecetas } from '$lib/miga/escena';
import { saludar } from '$lib/miga/saludo.svelte';
import { recordarSueno } from '$lib/miga/sueno';
import { sonido } from '$lib/sonido/sonido';
import MigaViva from './MigaViva.svelte';

const escena = escenaDeRecetas({ cantidad: 2, sinIngredientes: 1 });
const nombre = M.miga.boton(escena.estado!);
const dormida = M.miga.boton(`${M.miga.dormida} ${escena.estado}`);

let region: HTMLDivElement;
let asertiva: HTMLDivElement;

function boton(): HTMLButtonElement {
	return document.querySelector('.miga button') as HTMLButtonElement;
}

function clasesDeGesto(): string[] {
	return Array.from(document.querySelector('.miga svg.gata')?.classList ?? []).filter((clase) =>
		clase.startsWith('gesto-')
	);
}

function textoDelGlobo(): string | null {
	return document.querySelector('.miga .globo .celda:not(.oculto)')?.textContent ?? null;
}

beforeEach(() => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0));
	localStorage.clear();
	recordarSueno('despierta');
	resetearAvisoVisible();
	vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) =>
		window.setTimeout(() => cb(Date.now()), 0)
	);
	vi.stubGlobal('cancelAnimationFrame', (id: number) => window.clearTimeout(id));
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			constructor(private readonly alObservar: IntersectionObserverCallback) {}
			observe(objetivo: Element): void {
				this.alObservar(
					[{ isIntersecting: true, target: objetivo } as IntersectionObserverEntry],
					this as unknown as IntersectionObserver
				);
			}
			unobserve(): void {}
			disconnect(): void {}
		}
	);
	region = document.createElement('div');
	region.id = 'live-polite';
	asertiva = document.createElement('div');
	asertiva.id = 'live-assertive';
	document.body.append(region, asertiva);
});

afterEach(() => {
	vi.clearAllTimers();
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
	document.body.innerHTML = '';
	document.documentElement.removeAttribute('data-movimiento');
	recordarSueno('despierta');
	resetearAvisoVisible();
});

async function avanzarEspera(): Promise<void> {
	await vi.advanceTimersByTimeAsync(20100);
	await tick();
}

describe('MigaViva', () => {
	it('a las 12 muestra un solo botón con el estado fijo y sin violaciones de accesibilidad', async () => {
		await render(MigaViva, { escena });

		expect(document.querySelectorAll('.miga button')).toHaveLength(1);
		await expect
			.element(page.getByRole('button', { name: nombre, exact: true }))
			.toBeInTheDocument();
		const dibujo = document.querySelector('.miga svg.gata');
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
		const globo = document.querySelector('.miga .globo');
		expect(globo?.getAttribute('aria-hidden')).toBe('true');
		expect(textoDelGlobo()).toBe(escena.estado);
		vi.useRealTimers();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('un toque suena, anuncia una vez, no cambia el nombre y el globo vuelve al estado', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await render(MigaViva, { escena });

		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(reproducir).toHaveBeenCalledWith('miga-ronroneo');
		expect(region.textContent).toBe(escena.frases[0].texto);
		expect(boton().getAttribute('aria-label')).toBe(nombre);
		expect(textoDelGlobo()).toBe(escena.frases[0].texto);

		await vi.advanceTimersByTimeAsync(6000);
		expect(textoDelGlobo()).toBe(escena.estado);
	});

	it('un toque mudo suena miga-maullido y deja la región, el nombre y el alto iguales', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await render(MigaViva, { escena });

		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);
		const alto = boton().getBoundingClientRect().height;
		region.textContent = '';
		asertiva.textContent = '';
		reproducir.mockClear();

		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('miga-maullido');
		expect(region.textContent).toBe('');
		expect(asertiva.textContent).toBe('');
		expect(boton().getAttribute('aria-label')).toBe(nombre);
		expect(M.miga.globo).toContain(textoDelGlobo());
		expect(boton().getBoundingClientRect().height).toBe(alto);
	});

	it('con la preferencia vieja miga-suena-al-tocar en apagado un toque suena', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		localStorage.setItem('miga-suena-al-tocar', '0');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await render(MigaViva, { escena });

		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('miga-ronroneo');
	});

	it('a las 23 está dormida, el primer toque no despierta y el segundo despierta pase el tiempo que pase', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.setSystemTime(new Date(2026, 11, 23, 23, 0, 0));
		recordarSueno('dormida');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await render(MigaViva, { escena });

		expect(boton().getAttribute('aria-label')).toBe(dormida);
		expect(document.querySelector('svg.gata')?.classList.contains('dormida')).toBe(true);

		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(reproducir).toHaveBeenCalledWith('miga-dormida');
		expect(boton().getAttribute('aria-label')).toBe(dormida);
		expect(document.querySelector('svg.gata')?.classList.contains('dormida')).toBe(true);
		expect(region.textContent).toBe(M.miga.gestos.dormitar[0]);

		await vi.advanceTimersByTimeAsync(10 * 60 * 1000);
		reproducir.mockClear();
		region.textContent = '';
		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(reproducir).toHaveBeenCalledExactlyOnceWith('miga-despierta');
		expect(boton().getAttribute('aria-label')).toBe(nombre);
		expect(document.querySelector('svg.gata')?.classList.contains('dormida')).toBe(false);
		expect(region.textContent).toBe(M.miga.gestos.despertar[0]);
	});

	it('la espera nunca suena, aunque quede miga-suena-en-espera encendido', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		localStorage.setItem('miga-suena-en-espera', '1');
		const reproducir = vi.spyOn(sonido, 'reproducir');
		await render(MigaViva, { escena });

		await vi.advanceTimersByTimeAsync(3 * 20000 + 50);

		expect(reproducir).not.toHaveBeenCalled();
		expect(region.textContent?.startsWith('Miga ')).toBe(true);
	});

	it('con las animaciones desactivadas no hace ni anuncia gestos en la espera', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const activadas = await render(MigaViva, { escena });
		await vi.advanceTimersByTimeAsync(20100);
		expect(region.textContent?.startsWith('Miga ')).toBe(true);
		await activadas.unmount();
		region.textContent = '';

		AJUSTES.animaciones.guardar('desactivadas');
		await render(MigaViva, { escena });

		await vi.advanceTimersByTimeAsync(25000);
		expect(region.textContent).toBe('');
		await vi.advanceTimersByTimeAsync(6000);
		expect(region.textContent).toBe('');
		expect(clasesDeGesto()).toEqual([]);

		AJUSTES.animaciones.guardar('activadas');
		region.textContent = '';
		await vi.advanceTimersByTimeAsync(10100);
		expect(region.textContent?.startsWith('Miga ')).toBe(true);
		expect(clasesDeGesto().length).toBeGreaterThan(0);
	});

	it('con el foco en un campo de texto no hace ni anuncia gestos en la espera', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const control = await render(MigaViva, { escena });
		await vi.advanceTimersByTimeAsync(20100);
		expect(region.textContent?.startsWith('Miga ')).toBe(true);
		await control.unmount();
		region.textContent = '';

		const campo = document.createElement('input');
		campo.type = 'text';
		document.body.append(campo);
		campo.focus();
		await render(MigaViva, { escena });

		await vi.advanceTimersByTimeAsync(25000);
		expect(region.textContent).toBe('');
		await vi.advanceTimersByTimeAsync(6000);
		expect(region.textContent).toBe('');
		expect(clasesDeGesto()).toEqual([]);

		campo.blur();
		region.textContent = '';
		await vi.advanceTimersByTimeAsync(10100);
		expect(region.textContent?.startsWith('Miga ')).toBe(true);
	});

	it('con Anunciar sus gestos apagado la espera se ve sin anunciar, y encendido anuncia', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		localStorage.setItem(AJUSTES.miga.anunciarGestos.clave, '0');
		const sinAnuncio = await render(MigaViva, { escena });

		await vi.advanceTimersByTimeAsync(ENTRADA_MS + 20000 + 50);
		expect(clasesDeGesto().length).toBeGreaterThan(0);
		expect(region.textContent).toBe('');
		await sinAnuncio.unmount();

		localStorage.removeItem(AJUSTES.miga.anunciarGestos.clave);
		region.textContent = '';
		const conAnuncio = await render(MigaViva, { escena });

		await vi.advanceTimersByTimeAsync(ENTRADA_MS + 20000 + 50);
		expect(region.textContent?.startsWith('Miga ')).toBe(true);
		await conAnuncio.unmount();
	});

	it('con la preferencia vieja miga-cada-cuanto en seguido la espera sigue siendo normal', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		localStorage.setItem('miga-cada-cuanto', 'seguido');
		await render(MigaViva, { escena });

		await vi.advanceTimersByTimeAsync(15000);
		expect(clasesDeGesto()).toEqual([]);
		expect(region.textContent).toBe('');
		await vi.advanceTimersByTimeAsync(5050);
		expect(clasesDeGesto().length).toBeGreaterThan(0);
		expect(region.textContent?.startsWith('Miga ')).toBe(true);
	});

	it('un toque vuelve a empezar la cuenta de la espera', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		const control = await render(MigaViva, { escena });
		await vi.advanceTimersByTimeAsync(20100);
		expect(region.textContent?.startsWith('Miga ')).toBe(true);
		await control.unmount();
		vi.clearAllTimers();
		vi.setSystemTime(new Date(2026, 11, 23, 12, 0, 0));
		region.textContent = '';

		await render(MigaViva, { escena });
		await vi.advanceTimersByTimeAsync(15000);
		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);
		region.textContent = '';

		await vi.advanceTimersByTimeAsync(6050);
		expect(region.textContent).toBe('');
		expect(clasesDeGesto()).toEqual([]);
		await vi.advanceTimersByTimeAsync(15000);
		expect(region.textContent?.startsWith('Miga ')).toBe(true);
	});

	it('a 400 px con la letra al 200 % la frase no se sale del botón y con la normal va a la derecha del dibujo', async () => {
		const vista = await render(MigaViva, { escena });
		vista.container.style.width = '400px';
		const botonElemento = boton();
		const dibujo = botonElemento.querySelector('svg.gata') as SVGElement;
		const globo = botonElemento.querySelector('.globo') as HTMLElement;
		const letraAnterior = document.documentElement.style.fontSize;

		try {
			expect(globo.getBoundingClientRect().left).toBeGreaterThan(
				dibujo.getBoundingClientRect().right
			);

			document.documentElement.style.fontSize = '200%';
			expect(globo.getBoundingClientRect().right).toBeLessThanOrEqual(
				botonElemento.getBoundingClientRect().right
			);
			expect(globo.getBoundingClientRect().top).toBeGreaterThanOrEqual(
				dibujo.getBoundingClientRect().bottom
			);
		} finally {
			document.documentElement.style.fontSize = letraAnterior;
		}
	});

	it('al saludar despierta el gesto de bienvenida, reemplaza al de entrada y no anuncia nada', async () => {
		vi.setSystemTime(new Date(2026, 10, 1, 12, 0, 0));
		saludar();
		await render(MigaViva, { escena });
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(clasesDeGesto()).toEqual(['gesto-bienvenida']);
		expect(region.textContent).toBe('');
		expect(asertiva.textContent).toBe('');
		expect(textoDelGlobo()).toBe(escena.estado);

		await vi.advanceTimersByTimeAsync(ENTRADA_MS);
		expect(clasesDeGesto()).not.toContain('gesto-accesorio');
	});

	it('al saludar de noche se despierta y da la bienvenida', async () => {
		vi.setSystemTime(new Date(2026, 10, 2, 23, 0, 0));
		recordarSueno('dormida');
		saludar();
		await render(MigaViva, { escena });
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(document.querySelector('svg.gata')?.classList.contains('dormida')).toBe(false);
		expect(boton().getAttribute('aria-label')).toBe(nombre);
		expect(clasesDeGesto()).toEqual(['gesto-bienvenida']);
	});

	it('saluda si aparece 500 ms después del saludo', async () => {
		vi.setSystemTime(new Date(2026, 10, 3, 12, 0, 0));
		saludar();
		await vi.advanceTimersByTimeAsync(500);
		await render(MigaViva, { escena });
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(clasesDeGesto()).toEqual(['gesto-bienvenida']);
		expect(region.textContent).toBe('');
	});

	it('con Movimiento de Miga en Al tocarla no saluda', async () => {
		vi.setSystemTime(new Date(2026, 10, 4, 12, 0, 0));
		AJUSTES.miga.movimiento.guardar('toque');
		saludar();
		await render(MigaViva, { escena });
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(clasesDeGesto()).toEqual([]);
		expect(region.textContent).toBe('');
	});

	it('al abrir la música con AudioContext y fetch falsos, MigaViva muestra bienvenida', async () => {
		vi.stubGlobal(
			'AudioContext',
			class {
				state: AudioContextState = 'running';
				currentTime = 0;
				destination = {};
				createGain() {
					return {
						gain: {
							value: 0,
							cancelScheduledValues: vi.fn(),
							setValueAtTime: vi.fn(),
							linearRampToValueAtTime: vi.fn()
						},
						connect: vi.fn()
					};
				}
				createBufferSource() {
					return {
						buffer: null,
						connect: vi.fn(),
						start: vi.fn(),
						stop: vi.fn(),
						onended: null
					};
				}
				async decodeAudioData(datos: unknown) {
					return { duration: 4, datos };
				}
				async resume() {
					this.state = 'running';
				}
				async suspend() {
					this.state = 'suspended';
				}
			}
		);
		vi.stubGlobal(
			'fetch',
			vi.fn(async (ruta: string) => ({
				ok: true,
				arrayBuffer: async () => ({ duration: ruta.includes('miga-saludo') ? 4 : 24 })
			}))
		);

		await render(MigaViva, { escena });
		await tick();
		const { musica } = await import('$lib/sonido/musica');
		musica.abrir();
		for (let i = 0; i < 20; i++) await Promise.resolve();
		await tick();
		await vi.advanceTimersByTimeAsync(50);

		expect(clasesDeGesto()).toEqual(['gesto-bienvenida']);
		expect(region.textContent).toBe('');
		expect(asertiva.textContent).toBe('');
		expect(textoDelGlobo()).toBe(escena.estado);
	});

	it('de noche abre despierta y no se duerme sin avisar', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.setSystemTime(new Date(2026, 11, 23, 23, 0, 0));
		await render(MigaViva, { escena });
		await tick();

		expect(boton().getAttribute('aria-label')).toBe(nombre);
		const dibujo = document.querySelector('svg.gata');
		expect(dibujo?.classList.contains('dormida')).toBe(false);
		expect(dibujo?.classList.contains('acostada')).toBe(false);
		expect(dibujo?.classList.contains('adormilada')).toBe(false);
		expect(asertiva.textContent).toBe('');
		expect(region.textContent).toBe('');
	});

	it('a las 23 los tres pasos hacia el sueño salen a los 20, 40 y 60 segundos por la región urgente y no por la cortés', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0.9);
		vi.setSystemTime(new Date(2026, 11, 23, 23, 0, 0));
		await render(MigaViva, { escena });
		await tick();

		await vi.advanceTimersByTimeAsync(19999);
		expect(asertiva.textContent).toBe('');
		expect(document.querySelector('svg.gata')?.classList.contains('adormilada')).toBe(false);

		const pasos = ['adormecerse', 'acostarse', 'dormirse'] as const;
		for (const [indice, paso] of pasos.entries()) {
			if (indice > 0) await vi.advanceTimersByTimeAsync(19940);
			region.textContent = '';
			asertiva.textContent = '';
			await vi.advanceTimersByTimeAsync(60);
			await tick();
			const texto = M.miga.gestos[paso][1];
			expect(asertiva.textContent, paso).toBe(texto);
			expect(region.textContent, paso).toBe('');
			expect(textoDelGlobo(), paso).toBe(texto);
			const dibujo = document.querySelector('svg.gata')!;
			if (indice === 0) {
				expect(dibujo.classList.contains('adormilada')).toBe(true);
				expect(dibujo.classList.contains('acostada')).toBe(false);
				expect(boton().getAttribute('aria-label')).toBe(nombre);
			} else if (indice === 1) {
				expect(dibujo.classList.contains('acostada')).toBe(true);
				expect(dibujo.classList.contains('dormida')).toBe(false);
				expect(boton().getAttribute('aria-label')).toBe(nombre);
			} else {
				expect(dibujo.classList.contains('acostada')).toBe(true);
				expect(dibujo.classList.contains('dormida')).toBe(true);
				expect(boton().getAttribute('aria-label')).toBe(dormida);
			}
		}
	});

	it('un toque a los 30 segundos reinicia la cuenta y a los 50 vuelve a salir el primer paso', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.setSystemTime(new Date(2026, 11, 23, 23, 0, 0));
		await render(MigaViva, { escena });
		await tick();

		await vi.advanceTimersByTimeAsync(20060);
		await tick();
		expect(M.miga.gestos.adormecerse).toContain(asertiva.textContent);
		expect(clasesDeGesto()).toContain('gesto-adormecerse');
		expect(document.querySelector('svg.gata')?.classList.contains('adormilada')).toBe(true);

		await vi.advanceTimersByTimeAsync(9940);
		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);
		expect(document.querySelector('svg.gata')?.classList.contains('adormilada')).toBe(false);
		expect(document.querySelector('svg.gata')?.classList.contains('dormida')).toBe(false);

		region.textContent = '';
		asertiva.textContent = '';
		await vi.advanceTimersByTimeAsync(19949);
		expect(asertiva.textContent).toBe('');
		expect(document.querySelector('svg.gata')?.classList.contains('adormilada')).toBe(false);

		await vi.advanceTimersByTimeAsync(60);
		await tick();
		expect(M.miga.gestos.adormecerse).toContain(asertiva.textContent);
		expect(clasesDeGesto()).toContain('gesto-adormecerse');
		expect(region.textContent).toBe('');
		expect(document.querySelector('svg.gata')?.classList.contains('adormilada')).toBe(true);
	});

	it('el sueño se comparte entre secciones al desmontar y montar', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.setSystemTime(new Date(2026, 11, 23, 23, 0, 0));
		const otra = escenaDePedidos(null);
		const nombreOtra = M.miga.boton(otra.estado ?? M.miga.descripcion);
		const dormidaOtra = M.miga.boton(`${M.miga.dormida} ${otra.estado ?? M.miga.descripcion}`);

		const primera = await render(MigaViva, { escena });
		for (let i = 0; i < 3; i++) await avanzarEspera();
		expect(boton().getAttribute('aria-label')).toBe(dormida);
		await primera.unmount();

		const segunda = await render(MigaViva, { escena: otra });
		await tick();
		expect(segunda.container.querySelector('.miga button')?.getAttribute('aria-label')).toBe(
			dormidaOtra
		);
		expect(segunda.container.querySelector('svg.gata')?.classList.contains('dormida')).toBe(true);
		await segunda.unmount();

		const tercera = await render(MigaViva, { escena });
		await tick();
		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);
		boton().click();
		await tick();
		await vi.advanceTimersByTimeAsync(50);
		expect(boton().getAttribute('aria-label')).toBe(nombre);
		await tercera.unmount();

		const cuarta = await render(MigaViva, { escena: otra });
		await tick();
		expect(cuarta.container.querySelector('.miga button')?.getAttribute('aria-label')).toBe(
			nombreOtra
		);
		expect(cuarta.container.querySelector('svg.gata')?.classList.contains('dormida')).toBe(false);
		await cuarta.unmount();
	});

	it('si amanece mientras duerme, en la espera siguiente despierta sola y anuncia por la cortés', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.setSystemTime(new Date(2026, 11, 23, 23, 0, 0));
		recordarSueno('dormida');
		await render(MigaViva, { escena });
		await tick();
		expect(document.querySelector('svg.gata')?.classList.contains('dormida')).toBe(true);

		region.textContent = '';
		asertiva.textContent = '';
		vi.setSystemTime(new Date(2026, 11, 24, 6, 0, 0));
		await avanzarEspera();

		expect(asertiva.textContent).toBe('');
		expect(region.textContent).toBe(M.miga.gestos.despertar[0]);
		expect(boton().getAttribute('aria-label')).toBe(nombre);
		expect(document.querySelector('svg.gata')?.classList.contains('dormida')).toBe(false);
		expect(clasesDeGesto()).toContain('gesto-despertar');
	});

	it('si la app acaba de avisar, Miga no hace ni dice nada en esa espera', async () => {
		vi.spyOn(Math, 'random').mockReturnValue(0);
		vi.setSystemTime(new Date(2026, 11, 23, 23, 0, 0));
		await render(MigaViva, { escena });
		await tick();

		await vi.advanceTimersByTimeAsync(19500);
		avisar('Algo pasó.', 'error');
		await vi.advanceTimersByTimeAsync(60);
		region.textContent = '';
		asertiva.textContent = '';
		await vi.advanceTimersByTimeAsync(500);
		await tick();

		expect(clasesDeGesto()).toEqual([]);
		expect(region.textContent).toBe('');
		expect(asertiva.textContent).toBe('');
		expect(document.querySelector('svg.gata')?.classList.contains('adormilada')).toBe(false);
		expect(boton().getAttribute('aria-label')).toBe(nombre);
	});
});
