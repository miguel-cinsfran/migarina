import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const CARPETA = join(process.cwd(), 'src', 'lib', 'mensajes');

function archivosDeCodigo(): { nombre: string; fuente: string }[] {
	return readdirSync(CARPETA)
		.filter((nombre) => nombre.endsWith('.ts') && !nombre.endsWith('.spec.ts'))
		.map((nombre) => ({ nombre, fuente: readFileSync(join(CARPETA, nombre), 'utf-8') }));
}

describe('archivos de mensajes', () => {
	it('ninguno pasa de 200 líneas ni importa de ./ui salvo ui.ts', () => {
		const archivos = archivosDeCodigo();
		expect(archivos.length).toBeGreaterThan(0);
		for (const { nombre, fuente } of archivos) {
			const lineas = fuente.trimEnd().split(/\r?\n/).length;
			expect(lineas, nombre).toBeLessThanOrEqual(200);
			const importaUi = /from\s+['"]\.\/ui['"]/.test(fuente);
			expect(nombre === 'ui.ts' || !importaUi, nombre).toBe(true);
		}
	});
});
