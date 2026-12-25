export const DIBUJOS = [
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
	'olla'
] as const;

export type Dibujo = (typeof DIBUJOS)[number];

const PALABRAS: [Dibujo, string[]][] = [
	['galleta', ['galleta', 'alfajor', 'polvoron', 'cookie', 'macaron']],
	[
		'pastel',
		[
			'pastel',
			'torta',
			'tarta',
			'pastelito',
			'cupcake',
			'bizcocho',
			'budin',
			'brownie',
			'flan',
			'betun',
			'merengue',
			'gelatina',
			'postre'
		]
	],
	[
		'pan',
		[
			'pan',
			'bolillo',
			'concha',
			'rosca',
			'sandwich',
			'tostada',
			'dona',
			'chipa',
			'empanada',
			'tortilla',
			'masa'
		]
	],
	['chile', ['salsa', 'mole', 'chile', 'adobo', 'chimichurri', 'guacamole']],
	[
		'plato',
		[
			'arroz',
			'taco',
			'enchilada',
			'tamal',
			'ensalada',
			'pasta',
			'lasana',
			'espagueti',
			'pure',
			'milanesa',
			'quesadilla'
		]
	],
	['sopa', ['sopa', 'caldo', 'pozole', 'crema', 'guiso', 'locro']],
	['hamburguesa', ['hamburguesa']],
	['pizza', ['pizza']],
	['pescado', ['pescado', 'atun', 'ceviche']],
	['camaron', ['camaron', 'marisco']],
	['helado', ['helado', 'paleta', 'nieve']],
	['bebida', ['cafe', 'te', 'chocolate', 'atole', 'licuado', 'jugo', 'agua']],
	['zanahoria', ['verdura', 'zanahoria', 'vegetal']],
	['queso', ['queso', 'pizzeta']]
];

const TABLA = new Map<string, Dibujo>();
for (const [dibujo, palabras] of PALABRAS) {
	for (const palabra of palabras) TABLA.set(palabra, dibujo);
}

function normalizar(texto: string): string {
	return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function dibujoDe(palabra: string): Dibujo | undefined {
	const formas = [palabra];
	if (palabra.endsWith('s') && palabra.length > 3) {
		formas.push(palabra.slice(0, -1));
		if (palabra.endsWith('es') && palabra.length > 4) formas.push(palabra.slice(0, -2));
	}
	for (const forma of formas) {
		const dibujo = TABLA.get(forma);
		if (dibujo) return dibujo;
	}
	return undefined;
}

export function dibujoDeNombre(nombre: string): Dibujo {
	for (const palabra of normalizar(nombre).split(/[^\p{L}\p{N}]+/u)) {
		const dibujo = dibujoDe(palabra);
		if (dibujo) return dibujo;
	}
	return 'olla';
}
