import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	CLAVE_ASPECTO,
	FONDOS_TEMA,
	resolverTemaAspecto,
	type PreferenciaAspecto
} from './lib/aspecto/aspecto';
import {
	CLAVE_QUITAR_ANIMACIONES,
	leerAnimaciones,
	resolverMovimiento
} from './lib/aspecto/movimiento';

const html = readFileSync(new URL('./app.html', import.meta.url), 'utf8');

function guion(): string {
	const hallazgos = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
	expect(hallazgos, 'app.html debe tener un solo guion en línea').toHaveLength(1);
	return hallazgos[0][1];
}

type Estado = {
	fijados: Record<string, string>;
	meta: Record<string, string>;
	selectores: string[];
};

function ejecutarGuion(guardado: Record<string, string>, oscuro: boolean, reduce: boolean): Estado {
	const fijados: Record<string, string> = {};
	const meta: Record<string, string> = {};
	const selectores: string[] = [];
	const localStorage = {
		getItem: (clave: string) => guardado[clave] ?? null
	};
	const matchMedia = (consulta: string) => ({
		matches: consulta.includes('prefers-color-scheme') ? oscuro : reduce
	});
	const document = {
		documentElement: {
			setAttribute: (nombre: string, valor: string) => {
				fijados[nombre] = valor;
			}
		},
		querySelector: (selector: string) => {
			selectores.push(selector);
			return {
				setAttribute: (nombre: string, valor: string) => {
					meta[nombre] = valor;
				}
			};
		}
	};
	new Function('localStorage', 'matchMedia', 'document', guion())(
		localStorage,
		matchMedia,
		document
	);
	return { fijados, meta, selectores };
}

describe('estructura de app.html', () => {
	it('tiene un solo guion en línea antes de la cabeza', () => {
		expect(guion().trim().length).toBeGreaterThan(0);
		expect(html.indexOf('<script')).toBeLessThan(html.indexOf('%sveltekit.head%'));
	});

	it('el viewport deja acercar y respeta el marco seguro', () => {
		const meta = html.match(/<meta name="viewport" content="([^"]+)"/);
		expect(meta).not.toBeNull();
		expect(meta?.[1]).toContain('width=device-width');
		expect(meta?.[1]).toContain('viewport-fit=cover');
		expect(meta?.[1]).not.toContain('user-scalable=no');
		expect(meta?.[1]).not.toContain('maximum-scale=1');
	});

	it('conserva la meta de escala de texto y la del color de tema', () => {
		expect(html).toContain('<meta name="text-scale" content="scale" />');
		expect(html).toMatch(/<meta name="theme-color" content="#[0-9a-fA-F]{6}" \/>/);
	});
});

describe('el guion de arranque sigue a aspecto.ts', () => {
	it.each([
		['claro', false, 'claro'],
		['oscuro', false, 'oscuro'],
		['contraste', false, 'contraste'],
		[null, false, 'claro'],
		[null, true, 'oscuro']
	] as const)('con %s guardado y sistema oscuro %s aplica %s', (guardado, oscuro, esperado) => {
		const preferencia: PreferenciaAspecto = guardado ?? 'sistema';
		const { fijados, meta, selectores } = ejecutarGuion(
			guardado === null ? {} : { [CLAVE_ASPECTO]: guardado },
			oscuro,
			false
		);
		expect(fijados['data-tema']).toBe(resolverTemaAspecto(preferencia, oscuro));
		expect(fijados['data-tema']).toBe(esperado);
		expect(selectores).toContain('meta[name="theme-color"]');
		expect(meta['content']).toBe(FONDOS_TEMA[esperado]);
	});
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe('el guion de arranque sigue a movimiento.ts', () => {
	it.each([
		[{}, true, 'activo'],
		[{ animaciones: 'sistema' }, false, 'activo'],
		[{ animaciones: 'sistema' }, true, 'quieto'],
		[{ animaciones: 'activadas' }, true, 'activo'],
		[{ animaciones: 'desactivadas' }, false, 'quieto'],
		[{ animaciones: 'desactivadas' }, true, 'quieto'],
		[{ [CLAVE_QUITAR_ANIMACIONES]: 'true' }, false, 'quieto'],
		[{ [CLAVE_QUITAR_ANIMACIONES]: 'true' }, true, 'quieto'],
		[{ [CLAVE_QUITAR_ANIMACIONES]: 'false' }, true, 'activo'],
		[{ animaciones: 'activadas', [CLAVE_QUITAR_ANIMACIONES]: 'true' }, true, 'activo']
	] as [Record<string, string>, boolean, string][])(
		'con guardado %j y sistema reducido %s aplica %s',
		(guardado, reduce, esperado) => {
			const { fijados } = ejecutarGuion(guardado, false, reduce);
			expect(fijados['data-movimiento']).toBe(esperado);
			vi.stubGlobal('localStorage', {
				getItem: (clave: string) => guardado[clave] ?? null
			});
			expect(fijados['data-movimiento']).toBe(
				resolverMovimiento(leerAnimaciones(), reduce) ? 'activo' : 'quieto'
			);
		}
	);
});
