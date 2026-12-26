import '../../../app.css';
import type { Component } from 'svelte';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { iniciarToques } from '$lib/interfaz/toque';
import Mas from './Mas.svelte';
import Lapiz from './Lapiz.svelte';
import Olla from './Olla.svelte';

const fuentes = import.meta.glob('./*.svelte', {
	query: '?raw',
	import: 'default',
	eager: true
}) as Record<string, string>;
const hoja = import.meta.glob('./gestos-de-iconos.css', {
	query: '?raw',
	import: 'default',
	eager: true
});
const componentes = import.meta.glob('./*.svelte', { eager: true }) as Record<
	string,
	{ default: Component }
>;

function centro(elemento: Element): [number, number] {
	const rectangulo = elemento.getBoundingClientRect();
	return [(rectangulo.left + rectangulo.right) / 2, (rectangulo.top + rectangulo.bottom) / 2];
}

function distancia(a: [number, number], b: [number, number]): number {
	return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function esIdentidad(transform: string): boolean {
	return transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)';
}

let movimiento: string | null;

beforeEach(() => {
	movimiento = document.documentElement.getAttribute('data-movimiento');
	document.documentElement.setAttribute('data-movimiento', 'activo');
});

afterEach(() => {
	if (movimiento === null) document.documentElement.removeAttribute('data-movimiento');
	else document.documentElement.setAttribute('data-movimiento', movimiento);
	document.querySelectorAll('svg[data-gesto]').forEach((svg) => {
		svg.parentElement?.remove();
	});
});

const COMPARTIDOS = new Set([
	'galleta',
	'pastel',
	'pan',
	'chile',
	'plato',
	'sopa',
	'hamburguesa',
	'pizza',
	'pescado',
	'camaron',
	'helado',
	'bebida',
	'zanahoria',
	'queso',
	'musica'
]);

describe('gestos de los íconos', () => {
	it('cada ícono de la carpeta declara un gesto que existe en la hoja', () => {
		const texto = Object.values(hoja)[0] as string;
		const archivos = Object.entries(fuentes).filter(([ruta]) => !ruta.endsWith('/Icono.svelte'));
		expect(archivos).toHaveLength(49);

		const gestos = new Set<string>();
		for (const [ruta, fuente] of archivos) {
			const coincidencia = fuente.match(/gesto="([a-z-]+)"/);
			expect(coincidencia, `${ruta} no declara ningún gesto`).not.toBeNull();
			const gesto = coincidencia![1];
			gestos.add(gesto);
			const fotogramas = COMPARTIDOS.has(gesto) ? 'gesto-inclinar' : `gesto-${gesto}`;
			expect(texto, `${ruta}: falta @keyframes ${fotogramas}`).toContain(
				`@keyframes ${fotogramas}`
			);
			expect(texto, `${ruta}: falta la regla de ${gesto}`).toContain(`data-gesto='${gesto}'`);
		}
		expect(gestos.size).toBe(49);

		const duraciones = [...texto.matchAll(/animation:\s*gesto-[\w-]+\s+(\d+)ms/g)].map(
			(coincidencia) => Number(coincidencia[1])
		);
		expect(duraciones.length).toBeGreaterThan(0);
		for (const duracion of duraciones) {
			expect(duracion).toBeGreaterThanOrEqual(280);
			expect(duracion).toBeLessThanOrEqual(420);
		}
		for (const coincidencia of texto.matchAll(/@keyframes gesto-[\w-]+\s*\{([\s\S]*?)\n\s*\}/g)) {
			for (const propiedad of coincidencia[1].matchAll(/^\s*([\w-]+)\s*:/gm)) {
				expect(['transform', 'opacity']).toContain(propiedad[1]);
			}
		}
	});

	it('los quince gestos de los dibujos comparten una sola regla y un solo @keyframes', () => {
		const texto = Object.values(hoja)[0] as string;
		const reglas = [...texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(
			([, selector, cuerpo]) =>
				selector.includes('svg[data-gesto=') && cuerpo.includes('animation: gesto-inclinar')
		);
		expect(reglas).toHaveLength(1);
		for (const gesto of COMPARTIDOS) {
			expect(reglas[0][1], `falta el selector de ${gesto}`).toContain(`data-gesto='${gesto}'`);
		}
		expect([...texto.matchAll(/@keyframes gesto-inclinar\s*\{/g)]).toHaveLength(1);
	});

	it('ninguna animación de [data-tocado] pasa de 320 ms', () => {
		const texto = Object.values(hoja)[0] as string;
		const reglas = [...texto.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) =>
			selector.includes('[data-tocado]')
		);
		expect(reglas.length).toBeGreaterThan(0);
		for (const [, selector, cuerpo] of reglas) {
			for (const coincidencia of cuerpo.matchAll(/animation:\s*gesto-[\w-]+\s+(\d+)ms/g)) {
				expect(Number(coincidencia[1]), selector.trim()).toBeLessThanOrEqual(320);
			}
		}
	});

	it("con data-movimiento='quieto' no corre ninguna animación, y sin él corre la del ícono tocado y ninguna otra", async () => {
		const primero = document.createElement('button');
		primero.className = 'boton-principal';
		const segundo = document.createElement('button');
		segundo.className = 'boton-principal';
		const tercero = document.createElement('button');
		tercero.className = 'boton-principal';
		const uno = render(Mas);
		const dos = render(Lapiz);
		const tres = render(Olla);
		primero.appendChild(uno.container);
		segundo.appendChild(dos.container);
		tercero.appendChild(tres.container);
		document.body.append(primero, segundo, tercero);
		const soltar = iniciarToques(document.documentElement);

		try {
			expect(primero.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
			expect(primero.querySelector('svg')?.getAttribute('data-gesto')).toBe('mas');

			primero.style.transition = 'none';
			document.documentElement.setAttribute('data-movimiento', 'quieto');
			primero.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			expect(primero.hasAttribute('data-tocado')).toBe(true);
			expect(getComputedStyle(primero).filter).toBe('brightness(0.9)');
			expect(
				document.body
					.getAnimations({ subtree: true })
					.filter((animacion) => animacion instanceof CSSAnimation)
			).toEqual([]);
			expect(getComputedStyle(primero).transform).toBe('none');
			await new Promise((resolver) => setTimeout(resolver, 350));

			document.documentElement.setAttribute('data-movimiento', 'activo');
			primero.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			const animaciones = primero.querySelector('svg')!.getAnimations({ subtree: true });
			expect(animaciones).toHaveLength(1);
			expect(animaciones[0]).toBeInstanceOf(CSSAnimation);
			expect((animaciones[0] as CSSAnimation).animationName).toBe('gesto-mas');
			expect(segundo.querySelector('svg')!.getAnimations({ subtree: true })).toEqual([]);
			expect(tercero.querySelector('svg')!.getAnimations({ subtree: true })).toEqual([]);
			expect(getComputedStyle(segundo).filter).toBe('none');

			await new Promise((resolver) => setTimeout(resolver, 350));
			tercero.dispatchEvent(new MouseEvent('click', { bubbles: true }));
			const vapor = tercero.querySelector('svg')!.getAnimations({ subtree: true });
			expect(vapor).toHaveLength(1);
			expect((vapor[0] as CSSAnimation).animationName).toBe('gesto-olla');
		} finally {
			soltar();
			primero.remove();
			segundo.remove();
			tercero.remove();
		}
	});

	it.each(
		Object.keys(componentes)
			.filter((ruta) => !ruta.endsWith('/Icono.svelte'))
			.map((ruta) => ruta.split('/').pop()!.replace('.svelte', ''))
	)('a 24 px el gesto de %s mantiene el centro y mueve el dibujo', (nombre) => {
		const contenedor = document.createElement('div');
		contenedor.setAttribute('data-tocado', '');
		document.body.appendChild(contenedor);
		const Componente = componentes[`./${nombre}.svelte`].default;
		const vista = render(Componente, { tamano: '24px' } as never);
		contenedor.appendChild(vista.container);

		try {
			const svg = contenedor.querySelector('svg')!;
			const vapor = svg.querySelector('.vapor');
			const animaciones = svg.getAnimations({ subtree: true });
			expect(animaciones.length, `${nombre} no anima nada`).toBeGreaterThan(0);
			for (const animacion of animaciones) animacion.pause();
			const duracion = Number(animaciones[0].effect?.getTiming().duration);
			const centroInicial = centro(svg);
			const centroVaporInicial = vapor ? centro(vapor) : null;
			let huboCambio = false;
			let vaporSeMovio = false;
			for (let t = 0; t <= duracion; t += 15) {
				for (const animacion of animaciones) animacion.currentTime = t;
				expect(
					distancia(centroInicial, centro(svg)),
					`${nombre} se corre ${distancia(centroInicial, centro(svg)).toFixed(1)} px a ${t} ms`
				).toBeLessThanOrEqual(6);
				const transformaciones = [svg, ...svg.querySelectorAll('*')].map(
					(nodo) => getComputedStyle(nodo).transform
				);
				if (transformaciones.some((transform) => !esIdentidad(transform))) huboCambio = true;
				if (vapor && centroVaporInicial) {
					vaporSeMovio ||= distancia(centroVaporInicial, centro(vapor)) >= 2;
				}
			}
			expect(huboCambio, `${nombre} no cambia el dibujo`).toBe(true);
			if (nombre === 'Olla') {
				expect(vaporSeMovio, 'el vapor de la olla no se mueve 2 px').toBe(true);
			}
		} finally {
			contenedor.remove();
		}
	});
});
