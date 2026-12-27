import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { tick } from 'svelte';
import axe from 'axe-core';
import {
	REPOSO_MS,
	duracionDeGesto,
	type AccesorioMiga,
	type GestoMiga,
	type SuenoDeMiga
} from '$lib/dominio/miga';
import Gata from './Gata.svelte';

const gestos: GestoMiga[] = [
	'estirarse',
	'lamerse',
	'cabezada',
	'mirarCola',
	'olfatear',
	'accesorio',
	'amasar',
	'parpadearDespacio',
	'saltar',
	'revolcarse',
	'despertar'
];

const accesorios: AccesorioMiga[] = ['canasta', 'harina', 'cuchara', 'caja', 'ovillo'];

const gestosNuevos = [
	['maullar', 1600],
	['moverOrejas', 1600],
	['ladearCabeza', 1600],
	['saludar', 1600],
	['bienvenida', 2400],
	['sacudirse', 1600],
	['mirarArriba', 1600],
	['agacharse', 1600],
	['ronronear', 1600],
	['estornudar', 1600],
	['rascarse', 1600],
	['relamerse', 1600],
	['guino', 1600],
	['mimar', 1600],
	['frotarse', 1600],
	['bostezar', 2400],
	['perseguirCola', 2400],
	['cazarMariposa', 2400],
	['hacerseBolita', 2400],
	['comerGalleta', 2400],
	['bailar', 2400],
	['dormitar', 2400],
	['adormecerse', 2400],
	['acostarse', 2400],
	['dormirse', 2400]
] as const;

const partesNuevas = [
	'ojos-felices',
	'boca-abierta',
	'lengua',
	'brazo',
	'galleta',
	'miguitas',
	'mariposa',
	'zetas'
];

const enReposo = new Set([
	'gata-respirar',
	'gata-parpadear',
	'gata-mostrar-parpados',
	'gata-cola',
	'gata-orejas'
]);

function clasesDeGesto(dibujo: Element): string[] {
	return Array.from(dibujo.classList).filter((clase) => clase.startsWith('gesto-'));
}

function reglasDelDocumento(): CSSRule[] {
	return Array.from(document.styleSheets).flatMap((hoja) => Array.from(hoja.cssRules));
}

function reglasDeGesto(gesto: string): CSSStyleRule[] {
	return reglasDelDocumento().filter(
		(regla): regla is CSSStyleRule =>
			regla instanceof CSSStyleRule &&
			regla.selectorText.includes(`.gesto-${gesto}`) &&
			regla.style.animationName !== '' &&
			regla.style.animationName !== 'none'
	);
}

function milisegundos(valor: string): number {
	return valor.endsWith('ms') ? Number(valor.slice(0, -2)) : Number(valor.slice(0, -1)) * 1000;
}

async function enInstante<T>(
	gesto: GestoMiga,
	instante: number,
	accion: (dibujo: SVGSVGElement) => T
): Promise<T> {
	const raiz = document.documentElement;
	const movimiento = raiz.getAttribute('data-movimiento');
	raiz.setAttribute('data-movimiento', 'activo');
	const vista = render(Gata, { gesto });
	try {
		const dibujo = document.querySelector('svg.gata') as SVGSVGElement;
		for (const animacion of dibujo.getAnimations({ subtree: true })) {
			animacion.pause();
			animacion.currentTime = instante;
		}
		return accion(dibujo);
	} finally {
		await vista.unmount();
		if (movimiento === null) raiz.removeAttribute('data-movimiento');
		else raiz.setAttribute('data-movimiento', movimiento);
	}
}

async function doceMomentos<T>(
	gesto: GestoMiga,
	duracion: number,
	accion: (dibujo: SVGSVGElement, instante: number) => T
): Promise<T[]> {
	const raiz = document.documentElement;
	const movimiento = raiz.getAttribute('data-movimiento');
	raiz.setAttribute('data-movimiento', 'activo');
	const vista = render(Gata, { gesto });
	try {
		const dibujo = document.querySelector('svg.gata') as SVGSVGElement;
		const animaciones = dibujo.getAnimations({ subtree: true });
		for (const animacion of animaciones) animacion.pause();
		const salida: T[] = [];
		for (let i = 0; i < 12; i++) {
			const instante = Math.round((duracion * i) / 11);
			for (const animacion of animaciones) animacion.currentTime = instante;
			salida.push(accion(dibujo, instante));
		}
		return salida;
	} finally {
		await vista.unmount();
		if (movimiento === null) raiz.removeAttribute('data-movimiento');
		else raiz.setAttribute('data-movimiento', movimiento);
	}
}

function escalaDe(dibujo: SVGSVGElement): number {
	return dibujo.getBoundingClientRect().width / 120;
}

function enDibujo(dibujo: SVGSVGElement, x: number, y: number): { x: number; y: number } {
	const punto = new DOMPoint(x, y).matrixTransform(dibujo.getScreenCTM()!.inverse());
	return { x: punto.x, y: punto.y };
}

function opacidadEfectiva(elemento: Element | null): number {
	let opacidad = 1;
	for (let actual: Element | null = elemento; actual; actual = actual.parentElement) {
		if (!(actual instanceof SVGElement)) break;
		opacidad *= Number(getComputedStyle(actual).opacity);
	}
	return opacidad;
}

function giroDe(elemento: Element): number {
	const transform = getComputedStyle(elemento).transform;
	if (transform === 'none') return 0;
	const valores = transform
		.match(/^matrix\(([^)]+)\)$/)?.[1]
		.split(',')
		.map(Number);
	if (valores === undefined || valores.length !== 6) {
		throw new Error(`Transformación inesperada: ${transform}`);
	}
	return (Math.atan2(valores[1], valores[0]) * 180) / Math.PI;
}

function fotogramasDe(nombre: string): [string, CSSStyleDeclaration][] {
	const regla = reglasDelDocumento().find(
		(regla): regla is CSSKeyframesRule => regla instanceof CSSKeyframesRule && regla.name === nombre
	);
	if (!regla) throw new Error(`Falta la hoja de fotogramas ${nombre}`);
	const pares: [string, CSSStyleDeclaration][] = [];
	for (const fotograma of Array.from(regla.cssRules)) {
		if (!(fotograma instanceof CSSKeyframeRule)) continue;
		for (const clave of fotograma.keyText.split(',')) {
			pares.push([clave.trim(), fotograma.style]);
		}
	}
	return pares;
}

function reglaDeAnimacion(gesto: string, parte: string): CSSStyleRule {
	const regla = reglasDelDocumento().find(
		(regla): regla is CSSStyleRule =>
			regla instanceof CSSStyleRule &&
			regla.selectorText.includes(`.gesto-${gesto}`) &&
			regla.selectorText.includes(parte) &&
			regla.style.animationName !== '' &&
			regla.style.animationName !== 'none'
	);
	if (!regla) throw new Error(`Falta la animación de ${gesto} ${parte}`);
	return regla;
}

describe('Gata', () => {
	it('oculta el dibujo al lector', () => {
		render(Gata);

		const dibujo = document.querySelector('svg.gata');
		expect(dibujo?.getAttribute('aria-hidden')).toBe('true');
		expect(dibujo?.getAttribute('focusable')).toBe('false');
		expect(dibujo?.getAttribute('viewBox')).toBe('0 0 120 96');
		expect(dibujo?.querySelector('text')).toBeNull();
		expect(dibujo?.querySelector('title')).toBeNull();
	});

	it('dibuja cada parte en su grupo y conserva los dos corazones', () => {
		render(Gata, { gesto: 'saltar', accesorio: 'canasta' });

		const dibujo = document.querySelector('svg.gata')!;
		for (const parte of [
			'cola',
			'cola-viva',
			'cuerpo',
			'patas',
			'pata-derecha',
			'cabeza',
			'orejas',
			'ojos',
			'pupilas',
			'mejillas',
			'parpados',
			'accesorio',
			'corazon-uno',
			'corazon-dos'
		]) {
			expect(dibujo.querySelector(`.${parte}`), `falta el grupo .${parte}`).not.toBeNull();
		}
		expect(dibujo.querySelectorAll('.corazon')).toHaveLength(2);
	});

	it('la cabeza lleva la elipse de centro (58, 38.5), 22.5 por 20 y contorno', () => {
		render(Gata);

		const elipse = document.querySelector('svg.gata .cabeza > ellipse');
		expect(
			elipse &&
				Object.fromEntries(
					['cx', 'cy', 'rx', 'ry', 'fill', 'stroke', 'stroke-width'].map((nombre) => [
						nombre,
						elipse.getAttribute(nombre)
					])
				),
			'falta la elipse de la cabeza'
		).toEqual({
			cx: '58',
			cy: '38.5',
			rx: '22.5',
			ry: '20',
			fill: 'var(--color-miga-pelaje)',
			stroke: 'var(--color-miga-contorno)',
			'stroke-width': '1.8'
		});
	});

	it('el collar y su cascabel están dentro de cuerpo', () => {
		render(Gata);

		const collar = document.querySelector('svg.gata .cuerpo .collar');
		expect(collar, 'falta el grupo .collar dentro de .cuerpo').not.toBeNull();
		expect(collar!.querySelector('path')?.getAttribute('stroke')).toBe('var(--color-miga-collar)');
		expect(collar!.querySelector('circle')?.getAttribute('fill')).toBe(
			'var(--color-miga-cascabel)'
		);
	});

	it('dormida no deja ver nada del ojo', () => {
		render(Gata, { postura: 'dormida' });

		expect(getComputedStyle(document.querySelector('svg.gata .ojos')!).opacity).toBe('0');
		for (const parte of document.querySelectorAll(
			'svg.gata .ojos ellipse, svg.gata .ojos circle'
		)) {
			expect(opacidadEfectiva(parte)).toBe(0);
		}
		expect(opacidadEfectiva(document.querySelector('svg.gata .parpados'))).toBe(1);
	});

	it('las pupilas son elípticas y llevan dos brillos cada una dentro de .pupilas', () => {
		render(Gata);

		const pupilas = Array.from(document.querySelectorAll('svg.gata .pupilas ellipse'));
		const brillos = Array.from(document.querySelectorAll('svg.gata .pupilas circle'));
		expect(pupilas).toHaveLength(2);
		expect(brillos).toHaveLength(4);
		for (const pupila of pupilas) {
			expect(pupila.getAttribute('rx')).toBe('3.5');
			expect(pupila.getAttribute('ry')).toBe('4.4');
			const cx = Number(pupila.getAttribute('cx'));
			const propios = brillos.filter(
				(brillo) => Math.abs(Number(brillo.getAttribute('cx')) - cx) < 3
			);
			expect(propios, `la pupila en cx=${cx} no tiene dos brillos`).toHaveLength(2);
			expect(
				propios.map((brillo) => [brillo.getAttribute('r'), brillo.getAttribute('fill')]),
				`la pupila en cx=${cx} tiene brillos distintos`
			).toEqual([
				['1.6', 'var(--color-miga-brillo)'],
				['0.8', 'var(--color-miga-brillo)']
			]);
			expect(Number(propios[0].getAttribute('cy'))).toBeLessThan(Number(pupila.getAttribute('cy')));
		}
	});

	it('cada gesto pone su clase y null no pone ninguna', async () => {
		let vista = render(Gata);
		expect(clasesDeGesto(document.querySelector('svg.gata')!)).toEqual([]);
		await vista.unmount();

		for (const gesto of gestos) {
			vista = render(Gata, { gesto });
			expect(clasesDeGesto(document.querySelector('svg.gata')!)).toEqual([`gesto-${gesto}`]);
			await vista.unmount();
		}
	});

	it('cada accesorio dibuja su grupo con data-accesorio y sin accesorio no hay grupo', async () => {
		let vista = render(Gata);
		expect(document.querySelector('svg.gata .accesorio')).toBeNull();
		await vista.unmount();

		for (const accesorio of accesorios) {
			vista = render(Gata, { accesorio });
			expect(document.querySelector('svg.gata .accesorio')?.getAttribute('data-accesorio')).toBe(
				accesorio
			);
			await vista.unmount();
		}
	});

	it('cada postura pone sus clases y quieta pone la suya', async () => {
		const esperadas: Record<SuenoDeMiga, readonly string[]> = {
			despierta: [],
			adormilada: ['adormilada'],
			acostada: ['acostada'],
			dormida: ['acostada', 'dormida']
		};
		for (const [postura, clases] of Object.entries(esperadas)) {
			const vista = render(Gata, { postura: postura as SuenoDeMiga, quieta: true });
			const dibujo = document.querySelector('svg.gata')!;
			for (const clase of ['adormilada', 'acostada', 'dormida']) {
				expect(dibujo.classList.contains(clase), `${postura} ${clase}`).toBe(
					clases.includes(clase)
				);
			}
			expect(dibujo.classList.contains('quieta')).toBe(true);
			await vista.unmount();
		}
	});

	it('ningun fill ni stroke del dibujo es un color escrito a mano', () => {
		render(Gata, { gesto: 'saltar', accesorio: 'canasta' });

		const dibujo = document.querySelector('svg.gata')!;
		const elementos = Array.from(dibujo.querySelectorAll('[fill], [stroke]'));
		expect(elementos.length).toBeGreaterThan(0);
		for (const elemento of elementos) {
			for (const atributo of ['fill', 'stroke']) {
				const valor = elemento.getAttribute(atributo);
				if (valor !== null && valor !== 'none') {
					expect(valor, `${elemento.tagName}.${atributo} = ${valor}`).toMatch(
						/^var\(--color-[\w-]+\)$/
					);
				}
			}
		}
	});

	it('el movimiento vive solo bajo data-movimiento activo y nunca con quieta', () => {
		render(Gata, { postura: 'dormida' });

		const reglas = reglasDelDocumento();
		expect(
			reglas.some(
				(regla) =>
					regla instanceof CSSMediaRule && regla.conditionText.includes('prefers-reduced-motion')
			)
		).toBe(false);

		const animadas = reglas.filter(
			(regla): regla is CSSStyleRule =>
				regla instanceof CSSStyleRule &&
				(regla.style.animationName !== '' || regla.style.transitionProperty !== '')
		);
		expect(animadas.length).toBeGreaterThan(0);
		for (const regla of animadas) {
			expect(regla.selectorText).toMatch(/:root\[data-movimiento=["']activo["']\]/);
			expect(regla.selectorText).toContain(':not(.quieta)');
		}

		const corazon = reglas.find(
			(regla): regla is CSSStyleRule =>
				regla instanceof CSSStyleRule &&
				regla.style.opacity !== '' &&
				regla.selectorText.includes('.corazon') &&
				!regla.selectorText.includes('.corazon-')
		);
		expect(corazon?.style.opacity).toBe('0');
	});

	it('amasar alterna las patas cuatro veces y parpadearDespacio cierra los párpados una vez', () => {
		render(Gata);

		const reglas = reglasDelDocumento().filter(
			(regla): regla is CSSStyleRule => regla instanceof CSSStyleRule
		);
		const animacion = (gesto: string, parte: string, nombre: string) =>
			reglas.find(
				(regla) =>
					regla.selectorText.includes(gesto) &&
					regla.selectorText.includes(parte) &&
					regla.style.animationName.includes(nombre)
			);
		const izquierda = animacion('.gesto-amasar', '.pata-izquierda', 'gata-amasar-izquierda');
		const derecha = animacion('.gesto-amasar', '.pata-derecha', 'gata-amasar-derecha');
		const parpados = animacion('.gesto-parpadearDespacio', '.parpados', 'gata-parpadear-despacio');
		expect(izquierda?.style.animationDuration).toBe('400ms');
		expect(izquierda?.style.animationIterationCount).toBe('4');
		expect(derecha?.style.animationDuration).toBe('400ms');
		expect(derecha?.style.animationIterationCount).toBe('4');
		expect(parpados?.style.animationDuration).toBe('1600ms');
		expect(parpados?.style.animationIterationCount).toBe('1');
	});

	it('amasar empieza y termina con las dos patas abajo y levanta una pata distinta en cada fotograma', () => {
		render(Gata);

		const reglas = reglasDelDocumento();
		const nombreDe = (parte: string): string => {
			const regla = reglas.find(
				(regla): regla is CSSStyleRule =>
					regla instanceof CSSStyleRule &&
					regla.selectorText.includes('.gesto-amasar') &&
					regla.selectorText.includes(parte) &&
					regla.style.animationName !== ''
			);
			if (!regla) throw new Error(`Falta la animación de ${parte}`);
			return regla.style.animationName;
		};
		const fotogramas = (nombre: string): Map<string, string> => {
			const regla = reglas.find(
				(regla): regla is CSSKeyframesRule =>
					regla instanceof CSSKeyframesRule && regla.name === nombre
			);
			if (!regla) throw new Error(`Falta la hoja de fotogramas ${nombre}`);
			const pares: [string, string][] = [];
			for (const fotograma of Array.from(regla.cssRules)) {
				if (!(fotograma instanceof CSSKeyframeRule)) continue;
				for (const clave of fotograma.keyText.split(',')) {
					pares.push([clave.trim(), fotograma.style.transform]);
				}
			}
			return new Map(pares);
		};
		const izquierda = fotogramas(nombreDe('.pata-izquierda'));
		const derecha = fotogramas(nombreDe('.pata-derecha'));
		for (const [nombre, fotograma] of [
			['gata-amasar-izquierda', izquierda],
			['gata-amasar-derecha', derecha]
		] as const) {
			expect(fotograma.get('0%'), `${nombre} en 0%`).toBe('translateY(0px) scaleX(1)');
			expect(fotograma.get('100%'), `${nombre} en 100%`).toBe('translateY(0px) scaleX(1)');
		}
		const levantada = (fotograma: Map<string, string>) =>
			Array.from(fotograma.entries()).find(([, transform]) =>
				transform?.startsWith('translateY(-6px)')
			)?.[0];
		expect(levantada(izquierda)).toBeDefined();
		expect(levantada(derecha)).toBeDefined();
		expect(levantada(izquierda)).not.toBe(levantada(derecha));
	});

	it('cada gesto pone en marcha una animación propia y quieta no anima nada', async () => {
		const reposo = new Set([
			'gata-respirar',
			'gata-parpadear',
			'gata-mostrar-parpados',
			'gata-cola',
			'gata-orejas'
		]);
		const raiz = document.documentElement;
		const movimiento = raiz.getAttribute('data-movimiento');
		raiz.setAttribute('data-movimiento', 'activo');
		try {
			for (const gesto of gestos) {
				const vista = render(Gata, { gesto });
				const dibujo = document.querySelector('svg.gata')!;
				const animaciones = dibujo.getAnimations({ subtree: true });
				for (const animacion of animaciones) {
					if (animacion instanceof CSSAnimation) {
						expect(animacion.animationName, 'los fotogramas llevan el prefijo gata-').toMatch(
							/^gata-/
						);
					}
				}
				const propias = animaciones.filter(
					(animacion) => animacion instanceof CSSAnimation && !reposo.has(animacion.animationName)
				);
				expect(
					propias.length,
					`el gesto ${gesto} no pone en marcha ninguna animación`
				).toBeGreaterThan(0);
				await vista.unmount();
			}

			const quieta = render(Gata, { gesto: 'saltar', quieta: true });
			const dibujoQuieta = document.querySelector('svg.gata')!;
			expect(dibujoQuieta.getAnimations({ subtree: true })).toEqual([]);
			await quieta.unmount();
		} finally {
			if (movimiento === null) raiz.removeAttribute('data-movimiento');
			else raiz.setAttribute('data-movimiento', movimiento);
		}
	});

	it.each(gestosNuevos)(
		'el gesto %s pone en marcha animaciones propias que acaban a los %i ms',
		async (nombre, duracion) => {
			const raiz = document.documentElement;
			const movimiento = raiz.getAttribute('data-movimiento');
			raiz.setAttribute('data-movimiento', 'activo');
			try {
				const vista = render(Gata, { gesto: nombre as GestoMiga });
				const dibujo = document.querySelector('svg.gata')!;
				const animaciones = dibujo.getAnimations({ subtree: true });
				expect(
					animaciones.some(
						(animacion) =>
							animacion instanceof CSSAnimation && !enReposo.has(animacion.animationName)
					),
					`${nombre} no pone en marcha ninguna animación propia`
				).toBe(true);
				for (const animacion of animaciones) {
					if (animacion instanceof CSSAnimation) {
						expect(animacion.animationName, `${nombre} usa un fotograma sin prefijo`).toMatch(
							/^gata-/
						);
					}
				}
				const fines = reglasDeGesto(nombre).flatMap((regla) => {
					const duraciones = regla.style.animationDuration
						.split(',')
						.map((valor) => milisegundos(valor.trim()));
					const retrasos = (regla.style.animationDelay || '0ms')
						.split(',')
						.map((valor) => milisegundos(valor.trim()));
					const iteraciones = (regla.style.animationIterationCount || '1')
						.split(',')
						.map((valor) => valor.trim());
					return duraciones.map(
						(duracionAnimacion, indice) =>
							retrasos[indice % retrasos.length] +
							duracionAnimacion *
								(iteraciones[indice % iteraciones.length] === 'infinite'
									? Infinity
									: Number(iteraciones[indice % iteraciones.length]))
					);
				});
				expect(fines.length, `${nombre} no declara animaciones finitas`).toBeGreaterThan(0);
				const ultima = Math.max(...fines);
				expect(ultima, `${nombre} acaba demasiado pronto`).toBeGreaterThanOrEqual(duracion * 0.9);
				expect(ultima, `${nombre} acaba demasiado tarde`).toBeLessThanOrEqual(duracion);
				await vista.unmount();
			} finally {
				if (movimiento === null) raiz.removeAttribute('data-movimiento');
				else raiz.setAttribute('data-movimiento', movimiento);
			}
		}
	);

	it('sin gesto, cada parte nueva tiene opacidad calculada cero', () => {
		render(Gata);
		for (const parte of partesNuevas) {
			const elemento = document.querySelector(`svg.gata .${parte}`);
			expect(elemento, `falta .${parte}`).not.toBeNull();
			expect(getComputedStyle(elemento!).opacity, `.${parte} no nace oculta`).toBe('0');
		}
	});

	it('con quieta ninguno de los gestos nuevos anima nada', async () => {
		const raiz = document.documentElement;
		const movimiento = raiz.getAttribute('data-movimiento');
		raiz.setAttribute('data-movimiento', 'activo');
		try {
			for (const [nombre] of gestosNuevos) {
				const vista = render(Gata, { gesto: nombre as GestoMiga, quieta: true });
				expect(
					document.querySelector('svg.gata')!.getAnimations({ subtree: true }),
					`${nombre} anima con quieta`
				).toEqual([]);
				await vista.unmount();
			}
		} finally {
			if (movimiento === null) raiz.removeAttribute('data-movimiento');
			else raiz.setAttribute('data-movimiento', movimiento);
		}
	});

	it('ningún par de gestos nuevos usa el mismo conjunto de animaciones', () => {
		const conjuntos = gestosNuevos.map(([nombre]) =>
			reglasDeGesto(nombre)
				.flatMap((regla) => regla.style.animationName.split(','))
				.map((animacion) => animacion.trim())
				.sort()
				.join(',')
		);
		for (const [i, [nombre]] of gestosNuevos.entries()) {
			expect(conjuntos[i], `${nombre} no declara animaciones`).not.toBe('');
			for (let j = i + 1; j < conjuntos.length; j++) {
				expect(
					conjuntos[i],
					`${nombre} y ${gestosNuevos[j][0]} usan las mismas animaciones`
				).not.toBe(conjuntos[j]);
			}
		}
	});

	it('estirarse estira el cuerpo a mitad de la animación', async () => {
		const altoEnReposo = await enInstante(
			'estirarse',
			0,
			(dibujo) =>
				dibujo.querySelector('.cuerpo')!.getBoundingClientRect().height / escalaDe(dibujo)
		);
		const altoAMitad = await enInstante(
			'estirarse',
			800,
			(dibujo) =>
				dibujo.querySelector('.cuerpo')!.getBoundingClientRect().height / escalaDe(dibujo)
		);
		expect(altoAMitad).toBeGreaterThan(altoEnReposo * 1.3);
	});

	it('amasar levanta una pata al menos 5 unidades por encima de la otra', async () => {
		const diferencias = await doceMomentos('amasar', 1600, (dibujo) => {
			const izquierda = dibujo.querySelector('.pata-izquierda')!.getBoundingClientRect().top;
			const derecha = dibujo.querySelector('.pata-derecha')!.getBoundingClientRect().top;
			return Math.abs(izquierda - derecha) / escalaDe(dibujo);
		});
		expect(Math.max(...diferencias)).toBeGreaterThanOrEqual(5);
	});

	it('lamerse acerca la patita del brazo a la boca y oculta la pata derecha', async () => {
		const resultado = await enInstante('lamerse', 800, (dibujo) => {
			const patita = dibujo.querySelector('.brazo ellipse')!.getBoundingClientRect();
			const boca = dibujo.querySelector('path[d^="M58 47.4"]')!.getBoundingClientRect();
			const centroPatita = enDibujo(
				dibujo,
				patita.left + patita.width / 2,
				patita.top + patita.height / 2
			);
			const centroBoca = enDibujo(dibujo, boca.left + boca.width / 2, boca.top + boca.height / 2);
			return {
				distancia: Math.hypot(centroPatita.x - centroBoca.x, centroPatita.y - centroBoca.y),
				opacidadPata: opacidadEfectiva(dibujo.querySelector('.pata-derecha'))
			};
		});
		expect(resultado.distancia).toBeLessThan(10);
		expect(resultado.opacidadPata).toBe(0);
	});

	const partesVisibles: [string, number, string[]][] = [
		['maullar', 1600, ['.boca-abierta']],
		['bostezar', 2400, ['.boca-abierta', '.parpados']],
		['saludar', 1600, ['.brazo', '.ojos-felices']],
		['bienvenida', 2400, ['.brazo', '.ojos-felices', '.corazon-uno .corazon']],
		['rascarse', 1600, ['.brazo', '.ojos-felices']],
		['lamerse', 1600, ['.brazo', '.lengua']],
		['cazarMariposa', 2400, ['.brazo', '.mariposa']],
		['relamerse', 1600, ['.lengua']],
		['comerGalleta', 2400, ['.galleta', '.miguitas', '.ojos-felices']],
		['guino', 1600, ['.parpado-derecho']],
		['estornudar', 1600, ['.parpados']],
		['hacerseBolita', 2400, ['.parpados']],
		['estirarse', 2400, ['.parpados']],
		['ronronear', 1600, ['.ojos-felices']],
		['mimar', 1600, ['.ojos-felices', '.corazon-uno .corazon', '.corazon-dos .corazon']],
		['frotarse', 1600, ['.ojos-felices']],
		['bailar', 2400, ['.ojos-felices']],
		['amasar', 1600, ['.ojos-felices']]
	];

	it.each(partesVisibles)(
		'%s muestra las partes esperadas, oculta los ojos y vuelve a ocultarlas',
		async (gesto, duracion, selectores) => {
			const lecturas = await doceMomentos(gesto as GestoMiga, duracion, (dibujo) => ({
				partes: selectores.map((selector) => opacidadEfectiva(dibujo.querySelector(selector))),
				ojos: opacidadEfectiva(dibujo.querySelector('.ojos'))
			}));
			const ocultaOjos = selectores.includes('.parpados') || selectores.includes('.ojos-felices');
			for (const [i, selector] of selectores.entries()) {
				const momento = lecturas.reduce(
					(mejor, fila, indice) => (fila.partes[i] > lecturas[mejor].partes[i] ? indice : mejor),
					0
				);
				expect(
					lecturas[momento].partes[i],
					`${gesto} ${selector} nunca se ve`
				).toBeGreaterThanOrEqual(0.9);
				if (ocultaOjos) {
					expect(lecturas[momento].ojos, `${gesto} no oculta los ojos`).toBe(0);
				}
				expect(lecturas[lecturas.length - 1].partes[i], `${gesto} ${selector} no vuelve a 0`).toBe(
					0
				);
			}
		}
	);

	it('dormitar muestra las tres zetas en momentos distintos y las oculta al terminar', async () => {
		const lecturas = await doceMomentos('dormitar' as GestoMiga, 2400, (dibujo) => [
			opacidadEfectiva(dibujo.querySelector('.zeta-uno')),
			opacidadEfectiva(dibujo.querySelector('.zeta-dos')),
			opacidadEfectiva(dibujo.querySelector('.zeta-tres'))
		]);
		const primeros = [0, 1, 2].map((i) => lecturas.findIndex((fila) => fila[i] >= 0.9));
		expect(primeros.every((indice) => indice >= 0)).toBe(true);
		expect(new Set(primeros).size).toBe(3);
		expect(lecturas[lecturas.length - 1]).toEqual([0, 0, 0]);
	});

	it('a mitad de comerGalleta la galleta se ve y su borde de arriba queda por debajo de la boca', async () => {
		const datos = await enInstante('comerGalleta' as GestoMiga, 1200, (dibujo) => {
			const galleta = dibujo.querySelector('.galleta circle')!.getBoundingClientRect();
			const boca = dibujo.querySelector('path[d^="M58 47.4"]')!.getBoundingClientRect();
			const rect = dibujo.getBoundingClientRect();
			const factor = escalaDe(dibujo);
			return {
				opacidad: opacidadEfectiva(dibujo.querySelector('.galleta')),
				arriba: (galleta.top - rect.top) / factor,
				bocaAbajo: (boca.bottom - rect.top) / factor
			};
		});
		expect(datos.opacidad).toBe(1);
		expect(datos.arriba).toBeGreaterThan(datos.bocaAbajo);
	});

	it('cazarMariposa mantiene la mariposa dentro del dibujo en seis momentos repartidos', async () => {
		const momentos = await doceMomentos('cazarMariposa' as GestoMiga, 2400, (dibujo, instante) => {
			const mariposa = dibujo.querySelector('.mariposa')!;
			const rect = mariposa.getBoundingClientRect();
			const dibujoRect = dibujo.getBoundingClientRect();
			const factor = escalaDe(dibujo);
			const margen = (dibujoRect.height - 96 * factor) / 2;
			return {
				instante,
				opacidad: opacidadEfectiva(mariposa),
				centro: enDibujo(dibujo, rect.left + rect.width / 2, rect.top + rect.height / 2).x,
				izquierda: (rect.left - dibujoRect.left) / factor,
				derecha: (rect.right - dibujoRect.left) / factor,
				arriba: (rect.top - dibujoRect.top - margen) / factor,
				abajo: (rect.bottom - dibujoRect.top - margen) / factor
			};
		});
		for (const fraccion of [0.1, 0.25, 0.4, 0.55, 0.7, 0.8]) {
			const fila = momentos.find((momento) => momento.instante >= 2400 * fraccion)!;
			expect(fila.opacidad, `mariposa invisible a los ${fila.instante} ms`).toBeGreaterThanOrEqual(
				0.9
			);
			expect(
				fila.centro,
				`mariposa cruza la cabeza a los ${fila.instante} ms`
			).toBeGreaterThanOrEqual(88);
			expect(
				fila.izquierda,
				`mariposa sale por la izquierda a los ${fila.instante} ms`
			).toBeGreaterThanOrEqual(12);
			expect(
				fila.derecha,
				`mariposa sale por la derecha a los ${fila.instante} ms`
			).toBeLessThanOrEqual(108);
			expect(
				fila.arriba,
				`mariposa sale por arriba a los ${fila.instante} ms`
			).toBeGreaterThanOrEqual(10);
			expect(fila.abajo, `mariposa sale por abajo a los ${fila.instante} ms`).toBeLessThanOrEqual(
				96
			);
		}
	});

	it('cazarMariposa entra y sale por arriba a la derecha, mira a la derecha y casi alcanza la mariposa', async () => {
		const fotogramas = new Map(fotogramasDe('gata-mariposa'));
		const centroDe = (porcentaje: string): [number, number] => {
			const coincidencia = fotogramas
				.get(porcentaje)!
				.transform.match(/translate\(([\d.]+)px,\s*([\d.]+)px\)/)!;
			return [Number(coincidencia[1]), Number(coincidencia[2])];
		};
		expect(centroDe('0%')).toEqual([104, 14]);
		expect(centroDe('100%')).toEqual([104, 14]);
		expect(fotogramas.get('0%')?.opacity).toBe('0');
		expect(fotogramas.get('6%')?.opacity).toBe('1');
		expect(fotogramas.get('92%')?.opacity).toBe('1');
		expect(fotogramas.get('100%')?.opacity).toBe('0');
		for (const [, estilo] of fotogramasDe('gata-mariposa')) {
			const coincidencia = estilo.transform.match(/translate\(([\d.]+)px,\s*([\d.]+)px\)/);
			if (!coincidencia) continue;
			expect(Number(coincidencia[1])).toBeGreaterThanOrEqual(88);
			expect(Number(coincidencia[1])).toBeLessThanOrEqual(104);
			expect(Number(coincidencia[2])).toBeGreaterThanOrEqual(14);
			expect(Number(coincidencia[2])).toBeLessThanOrEqual(44);
		}
		const cabeza = new Map(fotogramasDe('gata-cazar-mariposa-cabeza'));
		expect(cabeza.get('25%')?.transform).toBe('rotate(10deg)');
		expect(cabeza.get('70%')?.transform).toBe('rotate(10deg)');
		const brazo = new Map(fotogramasDe('gata-cazar-mariposa-brazo'));
		expect(brazo.get('58%')?.opacity).toBe('1');
		expect(brazo.get('75%')?.opacity).toBe('1');
		const posicion = (instante: number) =>
			enInstante('cazarMariposa' as GestoMiga, instante, (dibujo) => {
				const mariposa = dibujo.querySelector('.mariposa')!.getBoundingClientRect();
				const patita = dibujo.querySelector('.brazo ellipse')!.getBoundingClientRect();
				return {
					mariposa: enDibujo(
						dibujo,
						mariposa.left + mariposa.width / 2,
						mariposa.top + mariposa.height / 2
					),
					patita: enDibujo(dibujo, patita.left + patita.width / 2, patita.top + patita.height / 2),
					opacidadBrazo: opacidadEfectiva(dibujo.querySelector('.brazo'))
				};
			});
		const alcance = await posicion(1584);
		const salto = await posicion(1730);
		expect(alcance.opacidadBrazo).toBe(1);
		expect(
			Math.hypot(alcance.mariposa.x - alcance.patita.x, alcance.mariposa.y - alcance.patita.y)
		).toBeLessThan(14);
		expect(salto.mariposa.y).toBeLessThan(alcance.mariposa.y);
	});

	it('los trazos sobre la cara usan pupila y los párpados y ojos felices son más gruesos', () => {
		render(Gata);
		const dibujo = document.querySelector('svg.gata')!;
		const trazos = [
			['.parpado-izquierdo', 'stroke', '2.4'],
			['.parpado-derecho', 'stroke', '2.4'],
			['.ojos-felices path', 'stroke', '2.6'],
			['path[d^="M58 47.4"]', 'stroke', null],
			['.boca-abierta > ellipse:first-child', 'fill', null]
		] as const;
		for (const [selector, atributo, grosor] of trazos) {
			const elemento = dibujo.querySelector(selector);
			expect(elemento, selector).not.toBeNull();
			expect(elemento!.getAttribute(atributo), selector).toBe('var(--color-miga-pupila)');
			if (grosor !== null) expect(elemento!.getAttribute('stroke-width')).toBe(grosor);
		}
	});

	it('las dos patas y la patita del brazo llevan contorno', () => {
		render(Gata);
		const dibujo = document.querySelector('svg.gata')!;
		for (const selector of ['.pata-izquierda ellipse', '.pata-derecha ellipse', '.brazo ellipse']) {
			const elipses = dibujo.querySelectorAll(selector);
			expect(elipses.length, selector).toBeGreaterThan(0);
			for (const elipse of elipses) {
				expect(elipse.getAttribute('stroke')).toBe('var(--color-miga-contorno)');
				expect(elipse.getAttribute('stroke-width')).toBe('1.6');
			}
		}
	});

	it('la mariposa tiene dos pares de alas claras, la galleta mide 9 y los corazones son de ovillo', () => {
		render(Gata, { gesto: 'saltar' });
		const dibujo = document.querySelector('svg.gata')!;
		const alas = Array.from(dibujo.querySelectorAll('.mariposa ellipse'));
		expect(dibujo.querySelector('.mariposa > ellipse')?.getAttribute('fill')).toBe(
			'var(--color-miga-pupila)'
		);
		expect(
			alas
				.slice(1)
				.map((ala) => [ala.getAttribute('rx'), ala.getAttribute('ry'), ala.getAttribute('fill')])
		).toEqual([
			['6', '7', 'var(--color-miga-ovillo)'],
			['6', '7', 'var(--color-miga-ovillo)'],
			['4', '5', 'var(--color-miga-ovillo)'],
			['4', '5', 'var(--color-miga-ovillo)']
		]);
		const aleteos = fotogramasDe('gata-mariposa')
			.map(([, estilo]) => estilo.transform.match(/scaleX\(([\d.]+)\)/)?.[1])
			.filter((valor): valor is string => valor !== undefined)
			.map(Number);
		expect(aleteos.length).toBeGreaterThan(0);
		expect(Math.min(...aleteos)).toBeCloseTo(0.55);
		expect(Math.max(...aleteos)).toBe(1);
		for (const [, estilo] of fotogramasDe('gata-cazar-mariposa-pupilas')) {
			const desplazamiento = estilo.transform.match(/translate\(([-\d.]+)px,\s*([-\d.]+)px\)/);
			if (!desplazamiento) continue;
			expect(Math.hypot(Number(desplazamiento[1]), Number(desplazamiento[2]))).toBeLessThanOrEqual(
				1.3
			);
		}
		const galleta = dibujo.querySelector('.galleta circle')!;
		expect(
			['cx', 'cy', 'r', 'fill', 'stroke', 'stroke-width'].map((atributo) =>
				galleta.getAttribute(atributo)
			)
		).toEqual(['58', '60', '9', 'var(--color-miga-carton)', 'var(--color-miga-contorno)', '1.4']);
		const chispas = dibujo.querySelectorAll('.galleta circle:not(:first-child)');
		expect(chispas).toHaveLength(3);
		for (const chispa of chispas) {
			expect(chispa.getAttribute('r')).toBe('1.5');
			expect(chispa.getAttribute('fill')).toBe('var(--color-miga-rayas)');
		}
		for (const miguita of dibujo.querySelectorAll('.miguitas circle')) {
			expect(miguita.getAttribute('r')).toBe('1.4');
			expect(miguita.getAttribute('fill')).toBe('var(--color-miga-carton)');
		}
		for (const corazon of dibujo.querySelectorAll('.corazon')) {
			expect(corazon.getAttribute('fill')).toBe('var(--color-miga-ovillo)');
		}
		const pasos = new Map(fotogramasDe('gata-comer-galleta'));
		expect(pasos.get('25%')?.transform).toContain('scale(0.8)');
		expect(pasos.get('45%')?.transform).toContain('scale(0.55)');
		expect(pasos.get('65%')?.transform).toContain('scale(0.3)');
		expect(pasos.get('80%')?.opacity).toBe('0');
	});

	it('moverOrejas gira cada oreja 24 grados hacia fuera y al final las dos a la vez', () => {
		const izquierda = new Map(fotogramasDe('gata-mover-oreja-izquierda'));
		const derecha = new Map(fotogramasDe('gata-mover-oreja-derecha'));
		const cabeza = new Map(fotogramasDe('gata-mover-orejas-cabeza'));
		expect(izquierda.get('15%')?.transform).toBe('rotate(-24deg)');
		expect(derecha.get('55%')?.transform).toBe('rotate(24deg)');
		expect(izquierda.get('80%')?.transform).toBe('rotate(-24deg)');
		expect(derecha.get('80%')?.transform).toBe('rotate(24deg)');
		expect(izquierda.get('100%')?.transform).toBe('rotate(0deg)');
		expect(derecha.get('100%')?.transform).toBe('rotate(0deg)');
		expect(cabeza.get('15%')?.transform).toBe('rotate(-4deg)');
		expect(cabeza.get('55%')?.transform).toBe('rotate(4deg)');
		expect(cabeza.get('80%')?.transform).toBe('rotate(0deg)');
	});

	it('las tres zetas de dormitar usan both como modo de relleno', () => {
		for (const selector of ['.zeta-uno', '.zeta-dos', '.zeta-tres']) {
			expect(reglaDeAnimacion('dormitar', selector).style.animationFillMode).toBe('both');
		}
	});

	it('ningún @keyframes queda sin uso y todos animan solo transform u opacidad', () => {
		const reglas = reglasDelDocumento();
		const definidos = reglas.filter(
			(regla): regla is CSSKeyframesRule => regla instanceof CSSKeyframesRule
		);
		const usados = new Set(
			reglas
				.filter((regla): regla is CSSStyleRule => regla instanceof CSSStyleRule)
				.flatMap((regla) =>
					regla.style.animationName
						.split(',')
						.map((nombre) => nombre.trim())
						.filter((nombre) => nombre !== '' && nombre !== 'none')
				)
		);
		expect(definidos.filter((regla) => !usados.has(regla.name)).map((regla) => regla.name)).toEqual(
			[]
		);
		for (const hoja of definidos) {
			for (const fotograma of Array.from(hoja.cssRules)) {
				if (!(fotograma instanceof CSSKeyframeRule)) continue;
				for (const propiedad of Array.from(fotograma.style)) {
					expect(propiedad, `${hoja.name} anima ${propiedad}`).toMatch(
						/^(transform|opacity|animation-timing-function)$/
					);
				}
			}
		}
	});

	it('con un gesto en marcha, la cola sigue meciéndose en cola-viva y el gesto gira solo en cola', async () => {
		const raiz = document.documentElement;
		const movimiento = raiz.getAttribute('data-movimiento');
		raiz.setAttribute('data-movimiento', 'activo');
		const vista = render(Gata, { gesto: 'saltar' });
		try {
			const dibujo = document.querySelector('svg.gata')!;
			const colaViva = dibujo.querySelector('.cola-viva');
			const cola = dibujo.querySelector('.cola');
			expect(colaViva, 'falta el grupo .cola-viva').not.toBeNull();
			expect(cola, 'falta el grupo .cola').not.toBeNull();
			const nombres = (elemento: Element) =>
				elemento
					.getAnimations()
					.filter((animacion): animacion is CSSAnimation => animacion instanceof CSSAnimation)
					.map((animacion) => animacion.animationName);
			expect(nombres(colaViva!)).toContain('gata-cola');
			expect(nombres(cola!)).toContain('gata-saltar-cola');
			expect(nombres(cola!)).not.toContain('gata-cola');
		} finally {
			await vista.unmount();
			if (movimiento === null) raiz.removeAttribute('data-movimiento');
			else raiz.setAttribute('data-movimiento', movimiento);
		}
	});

	it('en el instante 0 y al final de cada gesto, cola y accesorio están sin girar', async () => {
		const raiz = document.documentElement;
		const movimiento = raiz.getAttribute('data-movimiento');
		raiz.setAttribute('data-movimiento', 'activo');
		try {
			const todos: GestoMiga[] = [
				...gestos,
				...gestosNuevos.map(([nombre]) => nombre as GestoMiga)
			];
			for (const gesto of todos) {
				const vista = render(Gata, { gesto, accesorio: 'canasta' });
				const dibujo = document.querySelector('svg.gata')!;
				const animaciones = dibujo.getAnimations({ subtree: true });
				for (const animacion of animaciones) animacion.pause();
				const duracion = duracionDeGesto(gesto);
				for (const instante of [0, duracion]) {
					for (const animacion of animaciones) animacion.currentTime = instante;
					expect(
						giroDe(dibujo.querySelector('.cola')!),
						`${gesto} a los ${instante} ms`
					).toBeCloseTo(0, 3);
					expect(
						giroDe(dibujo.querySelector('.accesorio')!),
						`${gesto} a los ${instante} ms`
					).toBeCloseTo(0, 3);
				}
				await vista.unmount();
			}
		} finally {
			if (movimiento === null) raiz.removeAttribute('data-movimiento');
			else raiz.setAttribute('data-movimiento', movimiento);
		}
	});

	it('toda animación que se repite sin alternate tiene la misma postura en 0 % y en 100 %', async () => {
		const vista = render(Gata);
		try {
			const postura = (estilo: CSSStyleDeclaration) => `${estilo.transform}|${estilo.opacity}`;
			for (const regla of reglasDelDocumento()) {
				if (!(regla instanceof CSSStyleRule)) continue;
				const iteraciones = (regla.style.animationIterationCount || '1')
					.split(',')
					.map((valor) => valor.trim());
				const repite = iteraciones.some((valor) => valor === 'infinite' || Number(valor) > 1);
				const direccion = regla.style.animationDirection || '';
				if (!repite || direccion.includes('alternate')) continue;
				for (const nombre of regla.style.animationName
					.split(',')
					.map((valor) => valor.trim())
					.filter((valor) => valor !== '' && valor !== 'none')) {
					const fotogramas = fotogramasDe(nombre);
					const estiloDe = (clave: string) =>
						fotogramas.find(
							([valor]) =>
								valor === clave ||
								(clave === '0%' && valor === 'from') ||
								(clave === '100%' && valor === 'to')
						)?.[1];
					const inicio = estiloDe('0%');
					const fin = estiloDe('100%');
					expect(inicio, `${nombre} no tiene 0 %`).toBeDefined();
					expect(fin, `${nombre} no tiene 100 %`).toBeDefined();
					expect(postura(inicio!), `${regla.selectorText} ${nombre} salta al repetir`).toBe(
						postura(fin!)
					);
				}
			}
		} finally {
			await vista.unmount();
		}
	});

	it('mirarCola, accesorio y estornudar van seguidos de principio a fin', () => {
		render(Gata);
		const mirar = reglaDeAnimacion('mirarCola', '.cola');
		const accesorio = reglaDeAnimacion('accesorio', '.accesorio');
		expect(mirar.style.animationDuration).toBe('1600ms');
		expect(mirar.style.animationIterationCount).toBe('1');
		expect(accesorio.style.animationDuration).toBe('1600ms');
		expect(accesorio.style.animationIterationCount).toBe('1');

		const estornudo = new Map(fotogramasDe('gata-estornudar-cabeza'));
		expect(estornudo.has('41%')).toBe(false);
		expect(estornudo.get('40%')?.transform).toBe('translateY(-2px) rotate(-10deg)');
		expect(estornudo.get('40%')?.animationTimingFunction).toBe('cubic-bezier(0.5, 0, 0.8, 0.6)');
		expect(estornudo.get('45%')?.transform).toBe('translateY(4px) rotate(14deg)');
	});

	it('perseguir la cola gira el cuerpo sin scaleX y la cara desaparece en cada vuelta', () => {
		render(Gata);
		expect(reglaDeAnimacion('perseguirCola', '.gata-entera').style.animationName).toBe(
			'gata-girar-cuerpo'
		);
		const cuerpo = fotogramasDe('gata-girar-cuerpo');
		for (const [, estilo] of cuerpo) {
			expect(estilo.transform, `cuerpo deformado: ${estilo.transform}`).not.toMatch(/scale/);
		}
		const cara = fotogramasDe('gata-girar-cara');
		const vueltasSinCara: number[] = [];
		let enCero = false;
		for (const [clave, estilo] of cara) {
			if (Number(estilo.opacity) === 0 && !enCero) {
				enCero = true;
				vueltasSinCara.push(Number.parseFloat(clave));
			} else if (Number(estilo.opacity) === 1) {
				enCero = false;
			}
		}
		expect(vueltasSinCara.length).toBe(2);
		expect(cara[0][1].opacity).toBe('1');
		expect(cara[cara.length - 1][1].opacity).toBe('1');
	});

	it('estirarse, agacharse y hacerse bolita no escalan la cara', () => {
		render(Gata);
		for (const gesto of ['estirarse', 'agacharse', 'hacerseBolita'] as GestoMiga[]) {
			for (const regla of reglasDeGesto(gesto)) {
				const selectores = regla.selectorText.split(',');
				const tocaCara = selectores.some((selector) =>
					/\.(gata-entera|cabeza|cara|cara-recorte)\s*$/.test(selector.trim())
				);
				if (!tocaCara) continue;
				for (const nombre of regla.style.animationName.split(',')) {
					for (const [, estilo] of fotogramasDe(nombre.trim())) {
						expect(
							estilo.transform,
							`${gesto} deforma la cara con ${nombre}: ${estilo.transform}`
						).not.toMatch(/scale/);
					}
				}
			}
		}
	});

	it('revolcarse tumba el cuerpo de lado', () => {
		render(Gata);
		const entera = new Map(fotogramasDe('gata-revolcarse-entera'));
		expect(entera.get('24%')?.transform).toContain('rotate(80deg)');
		expect(entera.get('38%')?.transform).toContain('rotate(98deg)');
	});

	it('las posturas dibujan la cola enroscada, la cabeza acostada y las transiciones solo con movimiento activo', async () => {
		const raiz = document.documentElement;
		const movimiento = raiz.getAttribute('data-movimiento');
		try {
			const dormida = render(Gata, { postura: 'dormida' });
			const dibujo = document.querySelector('svg.gata')!;
			await tick();
			expect(opacidadEfectiva(dibujo.querySelector('.cola-enroscada'))).toBe(1);
			expect(opacidadEfectiva(dibujo.querySelector('.cola-viva'))).toBe(0);
			const cabeza = dibujo.querySelector('.cabeza')!;
			expect({
				translate: getComputedStyle(cabeza).translate,
				rotate: getComputedStyle(cabeza).rotate
			}).toEqual({ translate: '0px 24px', rotate: '6deg' });
			await dormida.unmount();

			const adormilada = render(Gata, { postura: 'adormilada' });
			const dibujoAdormilada = document.querySelector('svg.gata')!;
			await tick();
			expect(dibujoAdormilada.classList.contains('adormilada')).toBe(true);
			expect(getComputedStyle(dibujoAdormilada.querySelector('.ojos')!).scale).toBe('1 0.55');
			await adormilada.unmount();

			raiz.setAttribute('data-movimiento', 'activo');
			const activa = render(Gata, { postura: 'adormilada' });
			const dibujoActiva = document.querySelector('svg.gata')!;
			await tick();
			void getComputedStyle(dibujoActiva.querySelector('.cabeza')!).translate;
			await activa.rerender({ postura: 'acostada' });
			await tick();
			void getComputedStyle(dibujoActiva.querySelector('.cabeza')!).translate;
			const transiciones = dibujoActiva
				.getAnimations({ subtree: true })
				.filter((animacion) => animacion instanceof CSSTransition);
			expect(transiciones.length).toBeGreaterThan(0);
			await activa.unmount();

			const quieta = render(Gata, { postura: 'adormilada', quieta: true });
			const dibujoQuieta = document.querySelector('svg.gata')!;
			await tick();
			void getComputedStyle(dibujoQuieta.querySelector('.cabeza')!).translate;
			await quieta.rerender({ postura: 'acostada', quieta: true });
			await tick();
			expect(dibujoQuieta.getAnimations({ subtree: true })).toEqual([]);
			expect(getComputedStyle(dibujoQuieta.querySelector('.cabeza')!).translate).toBe('0px 24px');
			await quieta.unmount();

			raiz.setAttribute('data-movimiento', 'quieto');
			const apagada = render(Gata, { postura: 'adormilada' });
			const dibujoApagada = document.querySelector('svg.gata')!;
			await tick();
			void getComputedStyle(dibujoApagada.querySelector('.cabeza')!).translate;
			await apagada.rerender({ postura: 'acostada' });
			await tick();
			expect(dibujoApagada.getAnimations({ subtree: true })).toEqual([]);
			expect(getComputedStyle(dibujoApagada.querySelector('.cabeza')!).translate).toBe(
				'0px 24px'
			);
			await apagada.unmount();
		} finally {
			if (movimiento === null) raiz.removeAttribute('data-movimiento');
			else raiz.setAttribute('data-movimiento', movimiento);
		}
	});

	it('varias gatas en pantalla no comparten los recortes de cara y cuerpo', async () => {
		const primera = render(Gata, { postura: 'adormilada' });
		const segunda = render(Gata, { postura: 'dormida' });
		const gatas = Array.from(document.querySelectorAll('svg.gata'));
		expect(gatas).toHaveLength(2);
		const nombres = gatas.map((gata) => {
			const recorte = gata.querySelector('clipPath')?.getAttribute('id') ?? '';
			const estilo = gata.getAttribute('style') ?? '';
			expect(recorte.endsWith('-cara')).toBe(true);
			expect(estilo).toContain(`url(#${recorte})`);
			const cuerpo = recorte.replace(/-cara$/, '-cuerpo');
			expect(gata.querySelector(`clipPath[id="${cuerpo}"]`)).not.toBeNull();
			expect(estilo).toContain(`url(#${cuerpo})`);
			return recorte;
		});
		expect(new Set(nombres).size).toBe(2);
		for (const gata of gatas) {
			expect(gata.querySelector('.cara-recorte')).not.toBeNull();
			expect(gata.querySelector('.cuerpo-recorte')).not.toBeNull();
		}
		await primera.unmount();
		await segunda.unmount();
	});

	it('saltar se agacha para tomar impulso, se aplasta al caer y da un segundo salto más chico', () => {
		render(Gata);
		const fotogramas = new Map(fotogramasDe('gata-saltar'));
		expect(fotogramas.get('12%')?.transform).toBe('translateY(0px) scale(1.06, 0.89)');
		expect(fotogramas.get('28%')?.transform).toBe('translateY(-16px) scale(0.97, 1.05)');
		expect(fotogramas.get('47%')?.transform).toBe('translateY(0px) scale(1.08, 0.88)');
		expect(fotogramas.get('61%')?.transform).toBe('translateY(-8px) scale(0.98, 1.03)');
		expect(fotogramas.get('100%')?.transform).toBe('translateY(0px) scale(1, 1)');
	});

	it('bienvenida abre la boca a los 600 y a los 1750 ms y la cierra a los 1250 ms', async () => {
		const boca = (instante: number) =>
			enInstante('bienvenida' as GestoMiga, instante, (dibujo) =>
				opacidadEfectiva(dibujo.querySelector('.boca-abierta'))
			);
		expect(await boca(600)).toBeGreaterThanOrEqual(0.9);
		expect(await boca(1750)).toBeGreaterThanOrEqual(0.9);
		expect(await boca(1250)).toBe(0);
		const cola = new Map(fotogramasDe('gata-bienvenida-cola'));
		expect(cola.get('22%')?.transform).toBe('rotate(40deg)');
	});

	it('al pasar de dormida a bienvenida y a despertar, la cabeza parte de la postura dormida y se levanta de a poco', async () => {
		const raiz = document.documentElement;
		const movimiento = raiz.getAttribute('data-movimiento');
		raiz.setAttribute('data-movimiento', 'activo');
		try {
			for (const gesto of ['bienvenida', 'despertar'] as GestoMiga[]) {
				const vista = render(Gata, { postura: 'dormida' });
				const dibujo = document.querySelector('svg.gata')!;
				const cabeza = dibujo.querySelector('.cabeza')!;
				await tick();
				const posturaDormida = {
					translate: getComputedStyle(cabeza).translate,
					rotate: getComputedStyle(cabeza).rotate
				};
				expect(posturaDormida, 'postura dormida').toEqual({
					translate: '0px 24px',
					rotate: '6deg'
				});
				await vista.rerender({ postura: 'despierta', gesto });
				void getComputedStyle(cabeza).translate;
				const animaciones = dibujo.getAnimations({ subtree: true });
				for (const animacion of animaciones) animacion.pause();
				for (const animacion of animaciones) animacion.currentTime = 0;
				expect(
					{
						translate: getComputedStyle(cabeza).translate,
						rotate: getComputedStyle(cabeza).rotate
					},
					`${gesto} en el instante 0`
				).toEqual(posturaDormida);
				for (const animacion of animaciones) animacion.currentTime = 1200;
				expect(getComputedStyle(cabeza).translate, `${gesto} a los 1200 ms`).toBe('none');
				expect(getComputedStyle(cabeza).rotate, `${gesto} a los 1200 ms`).toBe('none');
				await vista.unmount();
			}

			const quieta = render(Gata, { postura: 'dormida', quieta: true });
			const dibujoQuieta = document.querySelector('svg.gata')!;
			await tick();
			await quieta.rerender({ postura: 'despierta', gesto: 'despertar', quieta: true });
			void getComputedStyle(dibujoQuieta.querySelector('.cabeza')!).translate;
			expect(dibujoQuieta.getAnimations({ subtree: true })).toEqual([]);
			expect(getComputedStyle(dibujoQuieta.querySelector('.cabeza')!).translate).toBe('none');
			expect(getComputedStyle(dibujoQuieta.querySelector('.cabeza')!).rotate).toBe('none');
			await quieta.unmount();

			raiz.setAttribute('data-movimiento', 'quieto');
			const apagada = render(Gata, { postura: 'dormida' });
			const dibujoApagada = document.querySelector('svg.gata')!;
			await tick();
			await apagada.rerender({ postura: 'despierta', gesto: 'despertar' });
			void getComputedStyle(dibujoApagada.querySelector('.cabeza')!).translate;
			expect(dibujoApagada.getAnimations({ subtree: true })).toEqual([]);
			expect(getComputedStyle(dibujoApagada.querySelector('.cabeza')!).translate).toBe('none');
			expect(getComputedStyle(dibujoApagada.querySelector('.cabeza')!).rotate).toBe('none');
			await apagada.unmount();
		} finally {
			if (movimiento === null) raiz.removeAttribute('data-movimiento');
			else raiz.setAttribute('data-movimiento', movimiento);
		}
	});

	it('no tiene violaciones de accesibilidad', async () => {
		render(Gata, { gesto: 'saltar', accesorio: 'canasta' });

		expect((await axe.run(document.body)).violations).toEqual([]);
	});
});

describe('reposo de Gata', () => {
	let avisos: ((visible: boolean) => Promise<void>)[] = [];
	let desconexiones: (() => boolean)[] = [];
	let movimientoAnterior: string | null = null;

	function reposoCorriendo(dibujo: Element): number {
		return dibujo
			.getAnimations({ subtree: true })
			.filter(
				(animacion) =>
					animacion instanceof CSSAnimation &&
					enReposo.has(animacion.animationName) &&
					animacion.playState === 'running'
			).length;
	}

	function ojosAbiertos(dibujo: Element): boolean {
		return (
			opacidadEfectiva(dibujo.querySelector('.ojos')) === 1 &&
			opacidadEfectiva(dibujo.querySelector('.parpados')) === 0
		);
	}

	function ojosCerrados(dibujo: Element): boolean {
		return (
			opacidadEfectiva(dibujo.querySelector('.ojos')) === 0 &&
			opacidadEfectiva(dibujo.querySelector('.parpados')) === 1
		);
	}

	function gestoCorriendo(dibujo: Element): boolean {
		return dibujo
			.getAnimations({ subtree: true })
			.some(
				(animacion) =>
					animacion instanceof CSSAnimation &&
					!enReposo.has(animacion.animationName) &&
					animacion.playState === 'running'
			);
	}

	beforeEach(() => {
		movimientoAnterior = document.documentElement.getAttribute('data-movimiento');
		document.documentElement.setAttribute('data-movimiento', 'activo');
		avisos = [];
		desconexiones = [];
		vi.stubGlobal(
			'IntersectionObserver',
			class {
				private conectado = true;
				constructor(private readonly alCambiar: IntersectionObserverCallback) {
					avisos.push((visible) => {
						this.alCambiar(
							[{ isIntersecting: visible } as IntersectionObserverEntry],
							this as unknown as IntersectionObserver
						);
						return tick();
					});
					desconexiones.push(() => !this.conectado);
				}
				observe(): void {}
				unobserve(): void {}
				disconnect(): void {
					this.conectado = false;
				}
			}
		);
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
	});

	afterEach(async () => {
		vi.clearAllTimers();
		vi.useRealTimers();
		vi.unstubAllGlobals();
		if (movimientoAnterior === null) document.documentElement.removeAttribute('data-movimiento');
		else document.documentElement.setAttribute('data-movimiento', movimientoAnterior);
	});

	it('a los 8 segundos de aparecer o de terminar el último gesto para el reposo y los ojos quedan abiertos', async () => {
		const vista = await render(Gata);
		await tick();
		const dibujo = document.querySelector('svg.gata')!;
		expect(reposoCorriendo(dibujo)).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(REPOSO_MS - 1);
		await tick();
		expect(reposoCorriendo(dibujo)).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(1);
		await tick();
		expect(reposoCorriendo(dibujo)).toBe(0);
		expect(ojosAbiertos(dibujo)).toBe(true);
		await vista.unmount();

		const dormida = await render(Gata, { postura: 'dormida' });
		await tick();
		const dibujoDormida = document.querySelector('svg.gata')!;
		expect(reposoCorriendo(dibujoDormida)).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(REPOSO_MS);
		await tick();
		expect(reposoCorriendo(dibujoDormida)).toBe(0);
		expect(ojosCerrados(dibujoDormida)).toBe(true);
		await dormida.unmount();

		const conGesto = await render(Gata, { gesto: 'saltar' });
		await tick();
		expect(gestoCorriendo(document.querySelector('svg.gata')!)).toBe(true);
		await vi.advanceTimersByTimeAsync(REPOSO_MS);
		await conGesto.rerender({ gesto: null });
		await tick();
		const dibujoDespues = document.querySelector('svg.gata')!;
		expect(reposoCorriendo(dibujoDespues)).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(REPOSO_MS);
		await tick();
		expect(reposoCorriendo(dibujoDespues)).toBe(0);
		expect(ojosAbiertos(dibujoDespues)).toBe(true);
		await conGesto.unmount();
	});

	it('un gesto nuevo o cambiar postura vuelve a poner el reposo y cuenta los 8 segundos de nuevo', async () => {
		const vista = await render(Gata);
		await tick();
		const dibujo = document.querySelector('svg.gata')!;
		await vi.advanceTimersByTimeAsync(REPOSO_MS);
		await tick();
		expect(reposoCorriendo(dibujo)).toBe(0);

		await vista.rerender({ gesto: 'saltar' });
		await tick();
		expect(reposoCorriendo(dibujo)).toBeGreaterThan(0);
		await vista.rerender({ gesto: 'estirarse' });
		await tick();
		expect(gestoCorriendo(dibujo)).toBe(true);
		await vista.rerender({ gesto: null });
		await tick();
		expect(reposoCorriendo(dibujo)).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(REPOSO_MS - 1);
		await tick();
		expect(reposoCorriendo(dibujo)).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(1);
		await tick();
		expect(reposoCorriendo(dibujo)).toBe(0);
		expect(ojosAbiertos(dibujo)).toBe(true);

		await vista.rerender({ postura: 'dormida' });
		await tick();
		expect(reposoCorriendo(dibujo)).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(REPOSO_MS);
		await tick();
		expect(reposoCorriendo(dibujo)).toBe(0);
		expect(ojosCerrados(dibujo)).toBe(true);

		await vista.rerender({ postura: 'despierta' });
		await tick();
		expect(reposoCorriendo(dibujo)).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(REPOSO_MS);
		await tick();
		expect(reposoCorriendo(dibujo)).toBe(0);
		expect(ojosAbiertos(dibujo)).toBe(true);
		await vista.unmount();
	});

	it('fuera de la vista no corre ningún reposo y al volver se mueve otros 8 segundos', async () => {
		const vista = await render(Gata);
		await tick();
		const dibujo = document.querySelector('svg.gata')!;
		expect(reposoCorriendo(dibujo)).toBeGreaterThan(0);
		expect(avisos).toHaveLength(1);

		await avisos[0](false);
		expect(reposoCorriendo(dibujo)).toBe(0);
		expect(ojosAbiertos(dibujo)).toBe(true);

		await avisos[0](true);
		expect(reposoCorriendo(dibujo)).toBeGreaterThan(0);
		await vi.advanceTimersByTimeAsync(REPOSO_MS);
		await tick();
		expect(reposoCorriendo(dibujo)).toBe(0);

		await avisos[0](false);
		expect(reposoCorriendo(dibujo)).toBe(0);
		await vista.rerender({ gesto: 'saltar' });
		await tick();
		expect(gestoCorriendo(dibujo)).toBe(true);
		await vista.rerender({ gesto: null });
		await tick();
		expect(reposoCorriendo(dibujo)).toBe(0);
		expect(ojosAbiertos(dibujo)).toBe(true);
		await vista.unmount();
		expect(desconexiones[0]()).toBe(true);
	});
});
