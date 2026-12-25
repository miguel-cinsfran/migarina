import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = process.cwd();
const SRC = join(RAIZ, 'src');

function listarSvelte(directorio: string): string[] {
	const encontrados: string[] = [];
	for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
		const ruta = join(directorio, entrada.name);
		if (entrada.isDirectory()) encontrados.push(...listarSvelte(ruta));
		else if (entrada.isFile() && ruta.endsWith('.svelte')) encontrados.push(ruta);
	}
	return encontrados;
}

function lineasProhibidas(
	patron: RegExp,
	esProhibida?: (coincidencia: RegExpMatchArray) => boolean
): string[] {
	const hallazgos: string[] = [];
	for (const ruta of listarSvelte(SRC)) {
		const nombre = relative(RAIZ, ruta).split(sep).join('/');
		readFileSync(ruta, 'utf8')
			.split(/\r?\n/)
			.forEach((linea, indice) => {
				const coincidencia = linea.match(patron);
				if (coincidencia && (!esProhibida || esProhibida(coincidencia))) {
					hallazgos.push(`${nombre}:${indice + 1}`);
				}
			});
	}
	return hallazgos;
}

describe('marcado prohibido', () => {
	it('ningún campo usa type="number"', () => {
		const hallazgos = lineasProhibidas(/\btype\s*=\s*["']number["']/);
		expect(hallazgos, `Líneas con type="number": ${hallazgos.join(', ')}`).toEqual([]);
	});

	it('ningún elemento usa role="tab", role="tablist" ni role="tabpanel"', () => {
		const hallazgos = lineasProhibidas(/\brole\s*=\s*["']tab(?:list|panel)?["']/);
		expect(hallazgos, `Líneas con role de pestaña: ${hallazgos.join(', ')}`).toEqual([]);
	});

	it('ningún elemento usa <dl>, <dt> ni <dd>', () => {
		const hallazgos = lineasProhibidas(/<(?:dl|dt|dd)(?![\w-])/i);
		expect(hallazgos, `Líneas con <dl>, <dt> o <dd>: ${hallazgos.join(', ')}`).toEqual([]);
	});

	it('ningún elemento usa un tabindex positivo', () => {
		const hallazgos = lineasProhibidas(
			/\btabindex\s*=\s*["'{]?\s*(\d+)/,
			(coincidencia) => Number(coincidencia[1]) > 0
		);
		expect(hallazgos, `Líneas con tabindex positivo: ${hallazgos.join(', ')}`).toEqual([]);
	});
});
