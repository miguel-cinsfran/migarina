import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Los colores se leen del CSS de verdad, no de una copia escrita aca: una
// copia se desincroniza y la prueba pasa a mentir en verde. Cada tema se lee
// de su propio bloque, para que un token ausente en un tema no lo tape el
// mismo token de otro tema.
const css = readFileSync(new URL('../../app.css', import.meta.url), 'utf8');

type Tema = 'claro' | 'oscuro' | 'contraste';

const temas: Tema[] = ['claro', 'oscuro', 'contraste'];

const esperados = [
	'surface',
	'surface-alt',
	'surface-raised',
	'text-primary',
	'text-secondary',
	'accent',
	'accion',
	'accion-hover',
	'sobre-accion',
	'accent-warm',
	'borde',
	'borde-fuerte',
	'canto',
	'canto-error',
	'error',
	'exito',
	'aviso',
	'miga-pelaje',
	'miga-claro',
	'miga-rayas',
	'miga-ojos',
	'miga-madera',
	'miga-carton',
	'miga-ovillo',
	'miga-pupila',
	'miga-brillo',
	'miga-nariz',
	'miga-mejillas',
	'miga-contorno',
	'miga-oreja',
	'miga-collar',
	'miga-cascabel'
];

function bloqueDe(tema: Tema): string {
	const patron =
		tema === 'claro'
			? /@theme\s*\{([\s\S]*?)\}/
			: new RegExp(`:root\\[data-tema=['"]${tema}['"]\\]\\s*\\{([\\s\\S]*?)\\}`);
	const encontrado = css.match(patron);
	if (!encontrado) throw new Error(`Falta el bloque del tema ${tema} en app.css`);
	return encontrado[1];
}

function token(bloque: string, tema: Tema, nombre: string): string {
	const encontrado = bloque.match(new RegExp(`--color-${nombre}:\\s*(#[0-9a-fA-F]{6})`));
	if (!encontrado) throw new Error(`Falta el token --color-${nombre} en el tema ${tema}`);
	return encontrado[1];
}

function luminancia(hex: string): number {
	const canales = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
	const lineal = canales.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
	return 0.2126 * lineal[0] + 0.7152 * lineal[1] + 0.0722 * lineal[2];
}

function contraste(a: string, b: string): number {
	const [alta, baja] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
	return (alta + 0.05) / (baja + 0.05);
}

const superficies = ['surface', 'surface-alt', 'surface-raised'];

describe('contraste de los tokens', () => {
	for (const tema of temas) {
		describe(`tema ${tema}`, () => {
			const bloque = bloqueDe(tema);

			for (const nombre of esperados) {
				it(`define el token ${nombre}`, () => {
					expect(
						() => token(bloque, tema, nombre),
						`tema ${tema}: falta el token ${nombre}`
					).not.toThrow();
				});
			}

			const textos = [
				'text-primary',
				'text-secondary',
				'accent',
				'accion',
				'accent-warm',
				'error',
				'exito',
				'aviso'
			];
			for (const nombre of textos) {
				for (const fondo of superficies) {
					it(`${nombre} sobre ${fondo} llega a 4,5 a 1`, () => {
						const valor = contraste(token(bloque, tema, nombre), token(bloque, tema, fondo));
						expect(
							valor,
							`tema ${tema}: ${nombre} sobre ${fondo} da ${valor.toFixed(2)} a 1`
						).toBeGreaterThanOrEqual(4.5);
					});
				}
			}

			for (const fondo of superficies) {
				it(`el borde de un control sobre ${fondo} llega a 3 a 1`, () => {
					const valor = contraste(token(bloque, tema, 'borde-fuerte'), token(bloque, tema, fondo));
					expect(
						valor,
						`tema ${tema}: borde-fuerte sobre ${fondo} da ${valor.toFixed(2)} a 1`
					).toBeGreaterThanOrEqual(3);
				});
			}

			it('el canto de error sobre surface llega a 3 a 1', () => {
				const valor = contraste(token(bloque, tema, 'canto-error'), token(bloque, tema, 'surface'));
				expect(
					valor,
					`tema ${tema}: canto-error sobre surface da ${valor.toFixed(2)} a 1`
				).toBeGreaterThanOrEqual(3);
			});

			for (const nombre of [
				'miga-contorno',
				'miga-collar',
				'miga-madera',
				'miga-carton',
				'miga-ovillo'
			]) {
				for (const fondo of superficies) {
					it(`${nombre} sobre ${fondo} llega a 3 a 1`, () => {
						const valor = contraste(token(bloque, tema, nombre), token(bloque, tema, fondo));
						expect(
							valor,
							`tema ${tema}: ${nombre} sobre ${fondo} da ${valor.toFixed(2)} a 1`
						).toBeGreaterThanOrEqual(3);
					});
				}
			}

			for (const fondo of ['miga-pelaje', 'miga-claro', 'miga-ojos']) {
				it(`miga-pupila sobre ${fondo} llega a 3 a 1`, () => {
					const valor = contraste(token(bloque, tema, 'miga-pupila'), token(bloque, tema, fondo));
					expect(
						valor,
						`tema ${tema}: miga-pupila sobre ${fondo} da ${valor.toFixed(2)} a 1`
					).toBeGreaterThanOrEqual(3);
				});
			}

			for (const fondo of ['accion', 'accion-hover', 'error']) {
				it(`el texto sobre ${fondo} llega a 4,5 a 1`, () => {
					const valor = contraste(token(bloque, tema, 'sobre-accion'), token(bloque, tema, fondo));
					expect(
						valor,
						`tema ${tema}: sobre-accion sobre ${fondo} da ${valor.toFixed(2)} a 1`
					).toBeGreaterThanOrEqual(4.5);
				});
			}
		});
	}

	it('ningun token del claro ni del oscuro es blanco puro ni negro puro', () => {
		// Sobre fondo claro el negro puro cansa la vista, y el blanco puro
		// aplasta la calidez del papel. Es decision de identidad, no de WCAG.
		for (const tema of ['claro', 'oscuro'] as Tema[]) {
			const bloque = bloqueDe(tema);
			for (const nombre of [
				'surface',
				'surface-alt',
				'surface-raised',
				'text-primary',
				'text-secondary'
			]) {
				expect(['#000000', '#ffffff'], `tema ${tema}: ${nombre} es un extremo puro`).not.toContain(
					token(bloque, tema, nombre).toLowerCase()
				);
			}
		}
	});
});
