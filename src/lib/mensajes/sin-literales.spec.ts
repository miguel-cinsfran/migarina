import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const RAIZ = process.cwd();
const LETRA = /[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/;

// Archivos que todavía no se mudaron a M: se saltean hasta su tarea.
const PENDIENTES: string[] = [];

// Cadenas que marcan los detectores y no son texto para la persona.
const EXCEPCIONES: string[] = [
	// Consulta de CSS para respetar el movimiento reducido, no texto.
	'(prefers-reduced-motion: reduce)',
	// Zona horaria fija del formato de fecha, no texto.
	"'UTC'"
];

function listarSvelte(directorio: string): string[] {
	const encontrados: string[] = [];
	for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
		const ruta = join(directorio, entrada.name);
		if (entrada.isDirectory()) encontrados.push(...listarSvelte(ruta));
		else if (entrada.isFile() && entrada.name.endsWith('.svelte')) encontrados.push(ruta);
	}
	return encontrados;
}

function relativa(ruta: string): string {
	return relative(RAIZ, ruta).split(sep).join('/');
}

function archivosPorRevisar(): string[] {
	const todos = [
		...listarSvelte(join(RAIZ, 'src', 'routes')),
		...listarSvelte(join(RAIZ, 'src', 'lib', 'componentes'))
	];
	return todos.filter((archivo) => !PENDIENTES.includes(relativa(archivo)));
}

function sinComentariosYEstilo(fuente: string): string {
	return fuente.replace(/<!--[\s\S]*?-->/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
}

function sinLlaves(texto: string): string {
	let anterior = '';
	let actual = texto;
	while (anterior !== actual) {
		anterior = actual;
		actual = actual.replace(/\{[^{}]*\}/g, '');
	}
	return actual;
}

// 1. Nodo de texto de la plantilla, fuera del script y fuera de llaves.
function nodosDeTexto(fuente: string): string[] {
	const limpia = sinComentariosYEstilo(fuente).replace(/<script[\s\S]*?<\/script>/g, '');
	const sinCodigo = sinLlaves(limpia).replace(/<[^>]*>/g, '');
	return sinCodigo
		.split('\n')
		.map((linea) => linea.trim())
		.filter((linea) => LETRA.test(linea));
}

// 2. Atributo hablado con valor entre comillas.
function atributosHablados(fuente: string): string[] {
	const limpia = sinComentariosYEstilo(fuente);
	const hallazgos: string[] = [];
	const patron =
		/(aria-label|aria-roledescription|placeholder|title|alt)\s*=\s*("([^"]*)"|'([^']*)')/g;
	let coincidencia: RegExpExecArray | null;
	while ((coincidencia = patron.exec(limpia)) !== null) {
		const valor = coincidencia[3] ?? coincidencia[4] ?? '';
		if (LETRA.test(valor)) hallazgos.push(valor);
	}
	return hallazgos;
}

function regionesDeCodigo(fuente: string): string {
	const limpia = sinComentariosYEstilo(fuente);
	const guiones = [...limpia.matchAll(/<script[\s\S]*?<\/script>/g)]
		.map((coincidencia) => coincidencia[0])
		.join('\n');
	let plantilla = limpia.replace(/<script[\s\S]*?<\/script>/g, '');
	const bloques: string[] = [];
	let anterior = '';
	while (anterior !== plantilla) {
		anterior = plantilla;
		plantilla = plantilla.replace(/\{([^{}]*)\}/g, (_todo, dentro: string) => {
			bloques.push(dentro);
			return '';
		});
	}
	return `${guiones}\n${bloques.join('\n')}`;
}

// Lo fijo de una cadena: sin las interpolaciones ${...}, que son código.
function parteFija(texto: string): string {
	if (!texto.startsWith('`')) return texto;
	let actual = texto.slice(1, -1);
	let anterior = '';
	while (anterior !== actual) {
		anterior = actual;
		actual = actual.replace(/\$\{[^{}]*\}/g, '');
	}
	return actual;
}

// 3. Cadena con letra y espacio dentro del script o de llaves.
function cadenasConTexto(fuente: string): string[] {
	const codigo = regionesDeCodigo(fuente)
		.replace(/import[\s\S]*?from\s*['"][^'"]*['"]/g, '')
		.replace(/^\s*import\s.+$/gm, '');
	const hallazgos: string[] = [];
	const patron = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*?`/g;
	let coincidencia: RegExpExecArray | null;
	while ((coincidencia = patron.exec(codigo)) !== null) {
		const texto = coincidencia[0];
		const fijo = parteFija(texto);
		if (
			LETRA.test(fijo) &&
			fijo.includes(' ') &&
			!EXCEPCIONES.some((excepcion) => texto.includes(excepcion))
		)
			hallazgos.push(texto);
	}
	return hallazgos;
}

// 4. Cadena entre comillas en el script o en llaves que empieza con
// mayúscula y trae al menos dos letras más: parece texto para la persona.
function cadenasConMayuscula(fuente: string): string[] {
	const codigo = regionesDeCodigo(fuente)
		.replace(/import[\s\S]*?from\s*['"][^'"]*['"]/g, '')
		.replace(/^\s*import\s.+$/gm, '');
	const hallazgos: string[] = [];
	const patron = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*?`/g;
	let coincidencia: RegExpExecArray | null;
	while ((coincidencia = patron.exec(codigo)) !== null) {
		const texto = coincidencia[0];
		if (EXCEPCIONES.some((excepcion) => texto.includes(excepcion))) continue;
		const fijo = parteFija(texto);
		const contenido = texto.startsWith('`') ? fijo : fijo.slice(1, -1);
		const letras = contenido.match(/[\p{L}]/gu) ?? [];
		if (/[\p{Lu}]/u.test(contenido.charAt(0)) && letras.length >= 3) hallazgos.push(texto);
	}
	return hallazgos;
}

describe('sin literales sueltos en .svelte', () => {
	it('no deja nodos de texto fuera de M', () => {
		expect(archivosPorRevisar().length).toBeGreaterThan(0);
		for (const archivo of archivosPorRevisar()) {
			const fuente = readFileSync(archivo, 'utf-8');
			const hallazgos = nodosDeTexto(fuente);
			expect(hallazgos, `${relativa(archivo)}: ${hallazgos.join(' | ')}`).toEqual([]);
		}
	});

	it('no deja atributos hablados con texto fijo', () => {
		expect(archivosPorRevisar().length).toBeGreaterThan(0);
		for (const archivo of archivosPorRevisar()) {
			const fuente = readFileSync(archivo, 'utf-8');
			const hallazgos = atributosHablados(fuente);
			expect(hallazgos, `${relativa(archivo)}: ${hallazgos.join(' | ')}`).toEqual([]);
		}
	});

	it('no deja cadenas con texto dentro del script ni de llaves', () => {
		expect(archivosPorRevisar().length).toBeGreaterThan(0);
		for (const archivo of archivosPorRevisar()) {
			const fuente = readFileSync(archivo, 'utf-8');
			const hallazgos = cadenasConTexto(fuente);
			expect(hallazgos, `${relativa(archivo)}: ${hallazgos.join(' | ')}`).toEqual([]);
		}
	});

	it('no deja cadenas con mayúscula inicial fuera de M', () => {
		expect(archivosPorRevisar().length).toBeGreaterThan(0);
		for (const archivo of archivosPorRevisar()) {
			const fuente = readFileSync(archivo, 'utf-8');
			const hallazgos = cadenasConMayuscula(fuente);
			expect(hallazgos, `${relativa(archivo)}: ${hallazgos.join(' | ')}`).toEqual([]);
		}
	});

	it('no quedan archivos pendientes de mudar', () => {
		expect(PENDIENTES).toEqual([]);
	});
});

describe('detectores de literales', () => {
	it('detector 1 marca el nodo y deja pasar {M.algo}', () => {
		expect(nodosDeTexto('<p>Hola mundo</p>')).toEqual(['Hola mundo']);
		expect(nodosDeTexto('<p>{M.comun.botonCancelar}</p>')).toEqual([]);
	});

	it('detector 2 marca el atributo y deja pasar {M.algo}', () => {
		expect(atributosHablados('<button aria-label="Abrir menú">X</button>')).toEqual(['Abrir menú']);
		expect(atributosHablados('<button aria-label={M.comun.abrirDe(nombre)}>X</button>')).toEqual(
			[]
		);
	});

	it('detector 3 marca la cadena y deja pasar {M.algo}', () => {
		expect(cadenasConTexto("<script>\nconst aviso = 'Hola mundo';\n</script>")).toEqual([
			"'Hola mundo'"
		]);
		expect(cadenasConTexto('<script>\nconst aviso = M.comun.agregado(nombre);\n</script>')).toEqual(
			[]
		);
	});

	it('detector 4 marca la cadena con mayúscula y deja pasar {M.algo}', () => {
		expect(cadenasConMayuscula("<script>\nconst aviso = 'Borrada';\n</script>")).toEqual([
			"'Borrada'"
		]);
		expect(
			cadenasConMayuscula('<script>\nconst aviso = M.comun.agregado(nombre);\n</script>')
		).toEqual([]);
	});
});
