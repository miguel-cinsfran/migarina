import { describe, expect, it } from 'vitest';
import type { EstadoMascota } from '$lib/dominio/mascota';
import type { Moneda } from '$lib/dominio/tipos';
import { M, plural } from './ui';

// Cada función de M se llama con argumentos por tipo según su aridad:
// nombres como Harina, números 1 y 3, e importes como $10.00.
// Las funciones con formas especiales llevan sus argumentos en ESPECIALES:
// las que reciben listas, las que aceptan nulo como reserva, la que recibe
// un booleano y las que fijan el recargo en nulo.
const monedaPrueba: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

function estado(cambios: Partial<EstadoMascota> = {}): EstadoMascota {
	return {
		pendientes: 0,
		pasados: 0,
		paraHoy: 0,
		sinFecha: 0,
		proximoDias: null,
		porCobrarCantidad: 0,
		porCobrarCentavos: 0,
		...cambios
	};
}

const ESPECIALES: Record<string, unknown[][]> = {
	'barra.nombrePestana': [
		['Recetas', true],
		['Recetas', false]
	],
	'ingredientes.etiquetaCantidad': [['gramos'], ['unidades']],
	'ingredientes.ficha': [
		['Harina', '$5.00', '1 kilo'],
		['Harina', '$5.00', '250 gramos']
	],
	'ingredientes.fichaDetalle': [
		['$5.00', '1 kilo'],
		['$5.00', '250 gramos']
	],
	'ingredientes.precioActual': [
		['$5.00', '1 kilo'],
		['$5.00', '250 gramos']
	],
	'ingredientes.lineaHistorial': [
		['27 de septiembre de 2026', '$5.00', '1 kilo'],
		['27 de septiembre de 2026', '$5.00', '250 gramos']
	],
	'ingredientes.eliminarBloqueo': [['Harina', ['Galletas', 'Tarta']]],
	'decoraciones.eliminarBloqueo': [['Crema', ['Galletas', 'Tarta']]],
	'decoraciones.ficha': [['Crema', '$2.00']],
	'decoraciones.detallePrecio': [['$2.00']],
	'recetas.ficha': [
		['Galletas', 1, null],
		['Galletas', 3, null],
		['Galletas', 1, 80],
		['Galletas', 3, 80]
	],
	'recetas.fichaDetalle': [
		[1, null],
		[3, null],
		[1, 80],
		[3, 80]
	],
	'recetas.linea': [
		['Harina', '1 kilo'],
		['Harina', '600 gramos'],
		['', '600 gramos']
	],
	'recetas.resumenIncompleto': [
		[{ sinPesoDeTaza: ['Azúcar'], sinCosto: [] }],
		[{ sinPesoDeTaza: [], sinCosto: ['Betún, receta'] }],
		[{ sinPesoDeTaza: [], sinCosto: ['Harina', 'Leche'] }],
		[{ sinPesoDeTaza: [], sinCosto: ['Harina', 'Leche', 'Sal', 'Mantequilla'] }],
		[{ sinPesoDeTaza: ['Azúcar'], sinCosto: ['Betún, receta'] }],
		[{ sinPesoDeTaza: [], sinCosto: [] }]
	],
	'recetas.rinde': [[1], [3]],
	'recetas.anuncioAgregadaLinea': [
		['Harina', '1 kilo', '$10.00'],
		['Harina', '600 gramos', '$10.00'],
		[null, '1 unidad', '$10.00'],
		[undefined, '3 unidades', '$10.00']
	],
	'recetas.anuncioQuitadaLinea': [
		['Harina', '$10.00'],
		[null, '$10.00'],
		[undefined, '$10.00'],
		['', '$10.00']
	],
	'recetas.anuncioAgregadoExtra': [['Pasaje', '$10.00']],
	'recetas.anuncioQuitadoExtra': [
		['Pasaje', '$10.00'],
		[null, '$10.00'],
		[undefined, '$10.00']
	],
	'recetas.tituloExtrasDe': [['Galletas']],
	'recetas.anuncioExtraMarcado': [['Crema', 'Precio por pieza: $35.00']],
	'recetas.anuncioExtraQuitado': [['Crema', 'Precio por pieza: $35.00']],
	'mercancias.fichaCompra': [
		['27 de septiembre de 2026', 1, '$15.00', '$20.00', '$17.00'],
		['27 de septiembre de 2026', 3, '$15.00', '$20.00', '$17.00']
	],
	'mercancias.gastosDetalle': [[['Pasaje $20.00', 'Gas $10.00']]],
	'mercancias.etiquetaEliminarCompra': [
		['27 de septiembre de 2026', 1, '$15.00'],
		['27 de septiembre de 2026', 3, '$15.00']
	],
	'mercancias.fichaDetalle': [
		['Platos', 1, '$15.00', '$20.00', '$17.00', '$25.50'],
		['Platos', 3, '$15.00', '$20.00', '$17.00', '$25.50']
	],
	'pedidos.tituloPendienteConFecha': [['3 de octubre de 2026']],
	'pedidos.totalYSaldo': [['$928.50', '$728.50']],
	'pedidos.detallePendienteConFecha': [['3 de octubre de 2026', '$928.50', '$728.50']],
	'pedidos.detallePendienteSinFecha': [['$928.50', '$728.50']],
	'pedidos.tituloEntregado': [['28 de septiembre de 2026']],
	'pedidos.detalleEntregado': [['28 de septiembre de 2026', '$852.00']],
	'pedidos.soloTotal': [['$852.00']],
	'pedidos.detallePorCobrar': [['28 de septiembre de 2026', '$852.00']],
	'pedidos.soloSaldo': [['$852.00']],
	'ajustes.valorRecordatorios': [
		[false, false, false],
		[true, false, false],
		[true, true, true]
	],
	'ajustes.miga.valor': [
		[true, 'sola'],
		[true, 'toque'],
		[true, 'quieta'],
		[false, 'sola'],
		[false, 'toque'],
		[false, 'quieta']
	],
	'recordatorios.avisoEntregaManana': [[null], ['Harina']],
	'recordatorios.avisoEntregaHoy': [[null], ['Harina']],
	'recordatorios.avisoCobros': [
		[1, '$10.00'],
		[3, '$10.00']
	],
	'respaldo.respaldoImportado': [
		[1, 1],
		[1, 3],
		[3, 1],
		[2, 2]
	],
	'mascota.aviso': [
		[estado(), monedaPrueba],
		[estado({ porCobrarCantidad: 1, porCobrarCentavos: 2500 }), monedaPrueba],
		[estado({ pendientes: 1, paraHoy: 1 }), monedaPrueba],
		[
			estado({
				pendientes: 3,
				paraHoy: 3,
				porCobrarCantidad: 2,
				porCobrarCentavos: 5000
			}),
			monedaPrueba
		],
		[estado({ pendientes: 2, pasados: 2 }), monedaPrueba],
		[estado({ pendientes: 1, proximoDias: 1 }), monedaPrueba],
		[estado({ pendientes: 1, proximoDias: 3 }), monedaPrueba],
		[estado({ pendientes: 1, sinFecha: 1 }), monedaPrueba],
		[estado({ pendientes: 2, proximoDias: 2, sinFecha: 1 }), monedaPrueba]
	],
	'miga.ingredientes': [
		[{ cantidad: 2, masViejo: { nombre: 'Harina', dias: 0 } }],
		[{ cantidad: 2, masViejo: { nombre: 'Harina', dias: 1 } }],
		[{ cantidad: 2, masViejo: { nombre: 'Harina', dias: 3 } }]
	],
	'miga.recetas': [
		[{ cantidad: 0, sinIngredientes: 0 }],
		[{ cantidad: 1, sinIngredientes: 0 }],
		[{ cantidad: 3, sinIngredientes: 0 }],
		[{ cantidad: 1, sinIngredientes: 1 }],
		[{ cantidad: 3, sinIngredientes: 2 }]
	],
	'miga.mercancias': [
		[{ cantidad: 1, masGanancia: { nombre: 'Platos', gananciaCentavos: 500 } }, monedaPrueba],
		[{ cantidad: 0, masGanancia: null }, monedaPrueba],
		[{ cantidad: 3, masGanancia: null }, monedaPrueba]
	],
	'miga.pedidos': [
		[{ nombre: 'Alba', dias: 0 }],
		[{ nombre: 'Alba', dias: 1 }],
		[{ nombre: 'Alba', dias: 3 }],
		[{ nombre: null, dias: 0 }],
		[{ nombre: null, dias: 2 }]
	],
	'miga.compras': [
		[{ nombre: 'Harina', dias: 0 }],
		[{ nombre: 'Harina', dias: 1 }],
		[{ nombre: 'Harina', dias: 3 }]
	],
	'miga.ajustes': [
		[{ ingredientes: 1, recetas: 1, mercancias: 1, pedidos: 1 }],
		[{ ingredientes: 3, recetas: 2, mercancias: 4, pedidos: 5 }]
	]
};

ESPECIALES['miga.inicio'] = ESPECIALES['mascota.aviso'];

function llamadasGenericas(aridad: number): unknown[][] {
	if (aridad === 0) return [[]];
	return [
		Array(aridad).fill('Harina'),
		Array(aridad).fill(1),
		Array(aridad).fill(3),
		Array(aridad).fill('$10.00')
	];
}

function llamadasPara(clave: string, aridad: number): unknown[][] {
	return ESPECIALES[clave] ?? llamadasGenericas(aridad);
}

type Registro = { clave: string; texto: string };

function recorrer(nodo: unknown, prefijo: string, registros: Registro[]): void {
	if (typeof nodo === 'string') {
		registros.push({ clave: prefijo, texto: nodo });
		return;
	}
	if (typeof nodo === 'function') {
		const funcion = nodo as (...args: unknown[]) => unknown;
		for (const args of llamadasPara(prefijo, funcion.length)) {
			try {
				const salida = funcion(...args);
				if (typeof salida === 'string') registros.push({ clave: prefijo, texto: salida });
			} catch {
				// Una forma que no aplica a esos argumentos: la cubre su caso
				// especial o no produce texto.
			}
		}
		return;
	}
	if (nodo !== null && typeof nodo === 'object') {
		for (const [clave, valor] of Object.entries(nodo))
			recorrer(valor, prefijo ? `${prefijo}.${clave}` : clave, registros);
	}
}

function textosDeM(): Registro[] {
	const registros: Registro[] = [];
	recorrer(M, '', registros);
	return registros;
}

// Palabras de charla, voseo y primera persona, en minúsculas: la búsqueda
// no distingue mayúsculas y exige palabra entera.
const PROHIBIDAS = [
	'aún',
	'vos',
	'podés',
	'tenés',
	'querés',
	'mirá',
	'anotá',
	'elegí',
	'escribí',
	'yo',
	'nosotros',
	'vamos',
	'conviene',
	'comerte'
];

function prohibidasEn(texto: string): string[] {
	const halladas: string[] = [];
	for (const palabra of PROHIBIDAS) {
		const patron = new RegExp(`(?<![\\p{L}\\p{N}_])${palabra}(?![\\p{L}\\p{N}_])`, 'iu');
		if (patron.test(texto)) halladas.push(palabra);
	}
	if (texto.includes('!')) halladas.push('!');
	if (texto.includes('¡')) halladas.push('¡');
	return halladas;
}

const EVITADAS = ['elimin', 'aplicaci', 'ajustes'];

function evitadasEn(texto: string): string[] {
	return EVITADAS.filter((raiz) => new RegExp(`(?<![\\p{L}\\p{N}_])${raiz}`, 'iu').test(texto));
}

const PLURALES_ROTOS = ['1 piezas', '1 unidades', '1 ingredientes', '1 recetas'];

function pluralesRotos(texto: string): string[] {
	return PLURALES_ROTOS.filter((forma) => texto.includes(forma));
}

// Sin parrafadas: con el lector, cada frase de más es tiempo de escucha.
// El tope sale de medir los textos el 01/10/2026: el más largo que se
// leía bien tenía 17 palabras.
const MAX_FRASES = 2;
const MAX_PALABRAS = 20;

function largoDe(texto: string): { frases: number; palabras: number } {
	return {
		frases: (texto.match(/[.?!](\s|$)/g) ?? []).length,
		palabras: texto.trim().split(/\s+/).length
	};
}

describe('voz de los textos de M', () => {
	it('no hace parrafadas', () => {
		for (const { clave, texto } of textosDeM()) {
			const { frases, palabras } = largoDe(texto);
			expect(frases <= MAX_FRASES && palabras <= MAX_PALABRAS, `${clave}: ${texto}`).toBe(true);
		}
	});

	it('no usa charla, voseo ni primera persona', () => {
		for (const { clave, texto } of textosDeM()) {
			expect(prohibidasEn(texto), `${clave}: ${texto}`).toEqual([]);
		}
	});

	it('usa las palabras de Android', () => {
		for (const { clave, texto } of textosDeM()) {
			if (clave.endsWith('.evento')) continue;
			expect(evitadasEn(texto), `${clave}: ${texto}`).toEqual([]);
		}
	});

	it('no nombra colores con palabras poco comunes', () => {
		const colores = ['teja', 'terracota', 'ocre', 'talavera'];
		for (const { clave, texto } of textosDeM()) {
			for (const color of colores) {
				const patron = new RegExp(`(?<![\\p{L}\\p{N}_])${color}(?![\\p{L}\\p{N}_])`, 'iu');
				expect(patron.test(texto), `${clave}: ${texto}`).toBe(false);
			}
		}
	});

	it('el 1 va en singular', () => {
		for (const { clave, texto } of textosDeM()) {
			expect(pluralesRotos(texto), `${clave}: ${texto}`).toEqual([]);
		}
	});

	it('las frases de Miga empiezan por su nombre y lo dicen una sola vez', () => {
		const frases = [
			M.miga.presentacion,
			...Object.values(M.miga.accesorio).flat(),
			...Object.values(M.miga.gestos).flat(),
			...Object.values(M.miga.secciones).flatMap((grupo) => grupo.map((item) => item.texto))
		];
		for (const frase of frases) {
			expect(frase.startsWith('Miga '), frase).toBe(true);
			expect(frase.match(/Miga/g)?.length, frase).toBe(1);
		}
	});
});

describe('frases nuevas de Miga', () => {
	it('anuncia la próxima entrega con cliente, sin cliente y en días', () => {
		expect(M.miga.pedidos({ nombre: 'Alba', dias: 0 })).toBe(
			'La próxima entrega es el pedido de Alba, hoy.'
		);
		expect(M.miga.pedidos({ nombre: 'Alba', dias: 1 })).toBe(
			'La próxima entrega es el pedido de Alba, mañana.'
		);
		expect(M.miga.pedidos({ nombre: 'Alba', dias: 3 })).toBe(
			'La próxima entrega es el pedido de Alba, en 3 días.'
		);
		expect(M.miga.pedidos({ nombre: null, dias: 2 })).toBe(
			'La próxima entrega es un pedido sin cliente, en 2 días.'
		);
	});

	it('anuncia el último precio anotado en hoy, ayer y hace días', () => {
		expect(M.miga.compras({ nombre: 'Harina', dias: 0 })).toBe(
			'El último precio anotado es el de Harina, de hoy.'
		);
		expect(M.miga.compras({ nombre: 'Harina', dias: 1 })).toBe(
			'El último precio anotado es el de Harina, de ayer.'
		);
		expect(M.miga.compras({ nombre: 'Harina', dias: 3 })).toBe(
			'El último precio anotado es el de Harina, de hace 3 días.'
		);
	});
});

describe('detectores de voz', () => {
	it('cuenta frases sin confundir el punto de un importe', () => {
		expect(largoDe('Total $102.00. Falta cobrar $82.00.')).toEqual({ frases: 2, palabras: 5 });
		expect(largoDe('¿Eliminar Galletas? Se elimina. Tu lista no cambia.').frases).toBe(3);
	});

	it('marca la palabra de charla y deja pasar la sobria', () => {
		expect(prohibidasEn('Cargando tus ingredientes, aún.')).toEqual(['aún']);
		expect(prohibidasEn('Cargando ingredientes.')).toEqual([]);
	});

	it('marca la palabra evitada y deja pasar la de Android', () => {
		expect(evitadasEn('Eliminar receta')).toEqual(['elimin']);
		expect(evitadasEn('Borrar receta')).toEqual([]);
	});

	it('marca el 1 en plural y deja pasar el singular', () => {
		expect(pluralesRotos('Rinde 1 piezas.')).toEqual(['1 piezas']);
		expect(pluralesRotos('Rinde 1 pieza.')).toEqual([]);
		expect(plural(1, 'pieza', 'piezas')).toBe('1 pieza');
		expect(plural(3, 'pieza', 'piezas')).toBe('3 piezas');
	});
});

describe('aviso de costo incompleto', () => {
	it('nombra el peso de la taza o el costo según lo que falta', () => {
		expect(M.recetas.resumenIncompleto({ sinPesoDeTaza: ['Azúcar'], sinCosto: [] })).toBe(
			'Falta el peso de una taza de Azúcar.'
		);
		expect(M.recetas.resumenIncompleto({ sinPesoDeTaza: [], sinCosto: ['Betún, receta'] })).toBe(
			'Falta el costo de Betún, receta.'
		);
	});

	it('une los nombres con Intl.ListFormat y resume a partir del cuarto', () => {
		expect(M.recetas.resumenIncompleto({ sinPesoDeTaza: [], sinCosto: ['Harina', 'Leche'] })).toBe(
			'Falta el costo de Harina y Leche.'
		);
		expect(
			M.recetas.resumenIncompleto({ sinPesoDeTaza: [], sinCosto: ['Harina', 'Leche', 'Sal'] })
		).toBe('Falta el costo de Harina, Leche y Sal.');
		expect(
			M.recetas.resumenIncompleto({
				sinPesoDeTaza: [],
				sinCosto: ['Harina', 'Leche', 'Sal', 'Mantequilla']
			})
		).toBe('Falta el costo de Harina, Leche y 2 más.');
	});

	it('dice las dos frases en un mismo párrafo y cae a Costo incompleto sin nombres', () => {
		expect(
			M.recetas.resumenIncompleto({
				sinPesoDeTaza: ['Azúcar'],
				sinCosto: ['Betún, receta']
			})
		).toBe('Falta el peso de una taza de Azúcar. Falta el costo de Betún, receta.');
		expect(M.recetas.resumenIncompleto({ sinPesoDeTaza: [], sinCosto: [] })).toBe(
			'Costo incompleto.'
		);
	});
});
