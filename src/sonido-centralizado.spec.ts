import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = process.cwd();
const SRC = join(RAIZ, 'src');
const PERMITIDOS = new Set([
	'src/routes/+layout.svelte',
	'src/lib/componentes/SeleccionDeSonidos.svelte'
]);

function listar(directorio: string): string[] {
	const encontrados: string[] = [];
	for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
		const ruta = join(directorio, entrada.name);
		if (entrada.isDirectory()) encontrados.push(...listar(ruta));
		else if (entrada.isFile() && ruta.endsWith('.svelte')) encontrados.push(ruta);
	}
	return encontrados;
}

describe('sonido.habilitar', () => {
	it('solo se llama desde el layout y desde SeleccionDeSonidos', () => {
		const otros = listar(SRC)
			.map((ruta) => ({
				ruta: relative(RAIZ, ruta).split(sep).join('/'),
				fuente: readFileSync(ruta, 'utf8')
			}))
			.filter(({ ruta, fuente }) => !PERMITIDOS.has(ruta) && fuente.includes('sonido.habilitar'))
			.map(({ ruta }) => ruta);

		expect(otros, `Llamadas a sonido.habilitar en: ${otros.join(', ')}`).toEqual([]);
	});
});
