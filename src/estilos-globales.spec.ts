import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./app.css', import.meta.url), 'utf8');
const limpio = css.replace(/\/\*[\s\S]*?\*\//g, '');

type Regla = { selector: string; cuerpo: string };

function reglasDe(texto: string): Regla[] {
	const encontradas: Regla[] = [];
	const patron = /([^{}]+)\{([^{}]*)\}/g;
	let coincidencia: RegExpExecArray | null;
	while ((coincidencia = patron.exec(texto)) !== null) {
		encontradas.push({ selector: coincidencia[1].trim(), cuerpo: coincidencia[2] });
	}
	return encontradas;
}

// Se leen las reglas sueltas, incluidas las que están dentro de @layer: una
// regex pegada a un selector concreto se rompe al reagrupar h1, h2, h3 y p.
function reglas(): Regla[] {
	return reglasDe(limpio);
}

function cuerposDe(selector: string): string[] {
	return reglas()
		.filter((regla) =>
			regla.selector
				.split(',')
				.some(
					(parte) =>
						parte.trim() === selector ||
						parte.trim().endsWith(selector) ||
						parte.trim().startsWith(`${selector} `)
				)
		)
		.map((regla) => regla.cuerpo);
}

function bloqueDe(inicio: string): string {
	const indice = limpio.indexOf(inicio);
	if (indice < 0) return '';
	const apertura = limpio.indexOf('{', indice + inicio.length);
	if (apertura < 0) return '';
	let profundidad = 0;
	for (let i = apertura; i < limpio.length; i++) {
		if (limpio[i] === '{') profundidad++;
		else if (limpio[i] === '}') {
			profundidad--;
			if (profundidad === 0) return limpio.slice(apertura + 1, i);
		}
	}
	return '';
}

describe('tipografía base', () => {
	it('h1, h2, h3 y p parten las palabras largas', () => {
		for (const selector of ['h1', 'h2', 'h3', 'p']) {
			const cuerpos = cuerposDe(selector);
			expect(cuerpos.length, `falta una regla para ${selector}`).toBeGreaterThan(0);
			expect(
				cuerpos.some((cuerpo) => /overflow-wrap\s*:\s*break-word/.test(cuerpo)),
				`${selector} debe partir palabras con overflow-wrap`
			).toBe(true);
		}
	});

	it('los títulos parten con guion manual, nunca automático', () => {
		for (const selector of ['h1', 'h2', 'h3']) {
			const cuerpos = cuerposDe(selector);
			expect(
				cuerpos.some((cuerpo) => /hyphens\s*:\s*manual/.test(cuerpo)),
				`${selector} debe llevar hyphens: manual`
			).toBe(true);
		}
		expect(limpio, 'no se permite hyphens: auto').not.toMatch(/hyphens\s*:\s*auto/);
	});
});

describe('movimiento de las vistas', () => {
	it('las vistas entran y salen con desplazamiento', () => {
		for (const [pseudo, animacion] of [
			['::view-transition-old(root)', 'salir-adelante'],
			['::view-transition-new(root)', 'entrar-adelante']
		] as const) {
			const cuerpos = cuerposDe(pseudo);
			expect(cuerpos.length, `falta la regla ${pseudo}`).toBeGreaterThan(0);
			expect(cuerpos.some((cuerpo) => cuerpo.includes(`animation: ${animacion}`))).toBe(true);
			expect(bloqueDe(`@keyframes ${animacion}`), `${animacion} debe desplazarse`).toContain(
				'translateX('
			);
		}
	});

	it('con movimiento quieto se apagan las animaciones', () => {
		const vistas = [
			...cuerposDe(":root[data-movimiento='quieto'] ::view-transition-old(root)"),
			...cuerposDe(":root[data-movimiento='quieto'] ::view-transition-new(root)")
		];
		expect(vistas.length).toBeGreaterThan(0);
		for (const cuerpo of vistas) {
			expect(/animation\s*:\s*none|animation-duration\s*:\s*0(?:\.\d+)?\s*ms/.test(cuerpo)).toBe(
				true
			);
		}
		const quieto = cuerposDe(":root[data-movimiento='quieto']").join('\n');
		expect(quieto).toMatch(/animation-duration\s*:\s*0(?:\.\d+)?\s*ms/);
		expect(quieto).toMatch(/transition-duration\s*:\s*0(?:\.\d+)?\s*ms/);
	});

	it('el movimiento no depende de la consulta del sistema', () => {
		expect(limpio).not.toContain('prefers-reduced-motion');
	});
});

describe('botones de acción con canto', () => {
	function cuerpoExacto(selector: string): string {
		return (
			reglas().find(
				(regla) =>
					regla.selector
						.split(',')
						.map((parte) => parte.trim().replace(/\s+/g, ' '))
						.join(', ') === selector
			)?.cuerpo ?? ''
		);
	}

	it('los botones llevan canto sólido de 3 px y al hundirse bajan 3 px y lo pierden', () => {
		expect(
			cuerpoExacto('.boton-principal, .boton-secundario, .boton-peligro, .boton-peligro-lleno')
		).toMatch(/box-shadow\s*:\s*0 3px 0 var\(--canto\)/);
		expect(cuerpoExacto('.boton-principal')).toContain('--canto: var(--color-canto)');
		expect(cuerpoExacto('.boton-secundario')).toContain('--canto: var(--color-accent)');
		expect(cuerpoExacto('.boton-peligro')).toContain('--canto: var(--color-error)');
		const hundida = reglas().find(
			(regla) =>
				regla.selector.includes('.boton-principal[data-tocado]') &&
				/transform\s*:\s*translateY\(3px\)/.test(regla.cuerpo)
		);
		expect(hundida?.cuerpo).toMatch(/box-shadow\s*:\s*0 0 0 var\(--canto\)/);
	});

	it('el anillo de foco de los botones se separa 5 px para no pisar el canto', () => {
		expect(
			cuerpoExacto(
				'.boton-principal:focus-visible, .boton-secundario:focus-visible, .boton-peligro:focus-visible, .boton-peligro-lleno:focus-visible'
			)
		).toMatch(/outline-offset\s*:\s*5px/);
	});
});

describe('bloque de filas', () => {
	it('declara .bloque en la capa de componentes con el radio de tarjeta y líneas entre filas', () => {
		expect(bloqueDe('@layer components')).toContain('.bloque {');
		const cuerpo = reglas().find((regla) => regla.selector === '.bloque')?.cuerpo ?? '';
		expect(cuerpo).toMatch(/display\s*:\s*grid/);
		expect(cuerpo).toMatch(/list-style\s*:\s*none/);
		expect(cuerpo).toMatch(/border\s*:\s*1px solid var\(--color-borde\)/);
		expect(cuerpo).toMatch(/border-radius\s*:\s*var\(--radio-tarjeta\)/);
		expect(cuerpo).toMatch(/background\s*:\s*var\(--color-surface-raised\)/);
		const separacion = reglas().find((regla) => regla.selector === '.bloque > * + *')?.cuerpo ?? '';
		expect(separacion).toMatch(/border-top\s*:\s*1px solid var\(--color-borde\)/);
	});

	it('ningún .svelte repite el radio de tarjeta en una regla de ul', () => {
		const raiz = fileURLToPath(new URL('.', import.meta.url));
		const repetidos: string[] = [];
		const visitar = (carpeta: string) => {
			for (const entrada of readdirSync(carpeta, { withFileTypes: true })) {
				const ruta = join(carpeta, entrada.name);
				if (entrada.isDirectory()) {
					visitar(ruta);
				} else if (entrada.name.endsWith('.svelte')) {
					const estilo = readFileSync(ruta, 'utf8').match(/<style>([\s\S]*?)<\/style>/)?.[1] ?? '';
					const sinComentarios = estilo.replace(/\/\*[\s\S]*?\*\//g, '');
					const copiado = reglasDe(sinComentarios).some(
						(regla) =>
							/\bul\b/.test(regla.selector) &&
							/border-radius\s*:\s*var\(--radio-tarjeta\)/.test(regla.cuerpo)
					);
					if (copiado) repetidos.push(relative(raiz, ruta));
				}
			}
		};
		visitar(raiz);
		expect(
			repetidos,
			`estos archivos repiten border-radius: var(--radio-tarjeta) en una regla de ul: ${repetidos.join(', ')}`
		).toEqual([]);
	});
});
