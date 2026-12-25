import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';
import { M } from '$lib/mensajes/ui';

const RAIZ = process.cwd();
const SRC = join(RAIZ, 'src');
const COMPONENTES = join(SRC, 'lib', 'componentes');

// Raíces leídas por clave, no por nombre escrito. Cada una lleva el motivo
// que justifica no mirar sus hojas una por una.
const DINAMICAS: { raiz: string; motivo: string }[] = [
	{
		raiz: 'miga.accesorio',
		motivo: 'escena.ts toma la frase con M.miga.accesorio[accesorio]'
	},
	{
		raiz: 'miga.gestos',
		motivo: 'el gesto que se anuncia se toma con M.miga.gestos[gesto]'
	},
	{
		raiz: 'miga.secciones',
		motivo: 'escena.ts toma las frases de la sección con M.miga.secciones[seccion]'
	}
];

function listar(directorio: string): string[] {
	const encontrados: string[] = [];
	for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
		const ruta = join(directorio, entrada.name);
		if (entrada.isDirectory()) encontrados.push(...listar(ruta));
		else if (entrada.isFile()) encontrados.push(ruta);
	}
	return encontrados;
}

function relativa(ruta: string): string {
	return relative(RAIZ, ruta).split(sep).join('/');
}

function fuentes(incluirPruebas: boolean): string[] {
	return listar(SRC)
		.filter((ruta) => incluirPruebas || !/\.(spec|test)\.[jt]s$/.test(ruta))
		.filter((ruta) => /\.(svelte|ts|js|html)$/.test(ruta))
		.map((ruta) => readFileSync(ruta, 'utf8'));
}

function clavesDeM(): string[] {
	const salida: string[] = [];
	function recorrer(nodo: unknown, prefijo: string[]): void {
		if (nodo !== null && typeof nodo === 'object' && !Array.isArray(nodo)) {
			for (const [clave, valor] of Object.entries(nodo)) recorrer(valor, [...prefijo, clave]);
			return;
		}
		salida.push(prefijo.join('.'));
	}
	recorrer(M, []);
	return salida;
}

function seccionesDeUi(): Record<string, string> {
	const fuente = readFileSync(join(SRC, 'lib', 'mensajes', 'ui.ts'), 'utf8');
	const secciones: Record<string, string> = {};
	const patron = /^\s*([A-Za-z_$][\w$]*)\s*:\s*(TEXTOS_DE_[A-Z_]+)\s*,?\s*$/gm;
	for (const coincidencia of fuente.matchAll(patron)) secciones[coincidencia[2]] = coincidencia[1];
	return secciones;
}

function rutasUsadas(texto: string, secciones: Record<string, string>): string[] {
	const hallazgos: string[] = [];
	let coincidencia: RegExpExecArray | null;
	const patronM = /(?<![A-Za-z0-9_$])M((?:\s*\.\s*[A-Za-z_$][\w$]*)+)/g;
	while ((coincidencia = patronM.exec(texto)) !== null) {
		hallazgos.push(coincidencia[1].replace(/\s+/g, '').slice(1));
	}
	const patronSeccion = /(?<![A-Za-z0-9_$])(TEXTOS_DE_[A-Z_]+)((?:\s*\.\s*[A-Za-z_$][\w$]*)+)/g;
	while ((coincidencia = patronSeccion.exec(texto)) !== null) {
		const clave = secciones[coincidencia[1]];
		if (clave !== undefined)
			hallazgos.push(`${clave}.${coincidencia[2].replace(/\s+/g, '').slice(1)}`);
	}
	return hallazgos;
}

describe('componentes', () => {
	it('todos los componentes se importan desde algún archivo de src', () => {
		const codigo = fuentes(false).join('\n');
		const componentes = listar(COMPONENTES).filter((ruta) => ruta.endsWith('.svelte'));
		expect(componentes.length).toBeGreaterThan(0);
		const huerfanos = componentes.filter((componente) => {
			const nombre = componente.slice(componente.lastIndexOf(sep) + 1);
			return !codigo.includes(nombre);
		});
		expect(huerfanos.map(relativa)).toEqual([]);
	});
});

describe('textos de M', () => {
	it('ninguna clave hoja queda sin usar', () => {
		const secciones = seccionesDeUi();
		const usadas = new Set(fuentes(true).flatMap((texto) => rutasUsadas(texto, secciones)));
		const claves = clavesDeM();
		expect(claves.length).toBeGreaterThan(0);
		const huerfanas = claves.filter(
			(clave) => !usadas.has(clave) && !DINAMICAS.some(({ raiz }) => clave.startsWith(`${raiz}.`))
		);
		expect(huerfanas).toEqual([]);
	});

	it('toda raíz dinámica tiene motivo y hojas debajo', () => {
		const claves = clavesDeM();
		for (const { raiz, motivo } of DINAMICAS) {
			expect(motivo.length, `la raíz ${raiz} necesita un motivo`).toBeGreaterThan(0);
			expect(
				claves.some((clave) => clave.startsWith(`${raiz}.`)),
				`raíz ${raiz} inexistente`
			).toBe(true);
		}
	});
});
