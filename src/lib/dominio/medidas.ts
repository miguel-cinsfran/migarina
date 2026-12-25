import type { FamiliaUnidad, Ingrediente, Medidas, Unidad } from './tipos';
import { aUnidadBase, familiaDe } from './unidades';

export const MEDIDAS_DE_FABRICA: Medidas = {
	tazaMl: 240,
	cucharadaMl: 15,
	cucharaditaMl: 5,
	uso: 'ambas'
};

const UNIDADES_DE_HOY: Record<FamiliaUnidad, Unidad[]> = {
	peso: ['g', 'kg'],
	volumen: ['ml', 'l'],
	conteo: ['u', 'docena']
};

const UNIDADES_DE_COCINA: Unidad[] = ['taza', 'cucharada', 'cucharadita'];

const PESOS_POR_TAZA: Record<string, number> = {
	harina: 120,
	'harina de trigo': 120,
	'harina integral': 113,
	'harina de almendra': 96,
	azucar: 198,
	'azucar morena': 213,
	'azucar glass': 113,
	'azucar impalpable': 113,
	mantequilla: 226,
	cacao: 84,
	maicena: 112,
	avena: 113,
	'chispas de chocolate': 170,
	'nuez picada': 113,
	'coco rallado': 53,
	'leche en polvo': 100,
	'queso crema': 227,
	'crema agria': 227,
	arroz: 198,
	pasas: 149
};

function normalizar(texto: string): string {
	return texto
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.trim()
		.replace(/\s+/g, ' ');
}

function mililitrosDe(unidad: Unidad, medidas: Medidas): number | null {
	if (unidad === 'taza') return medidas.tazaMl;
	if (unidad === 'cucharada') return medidas.cucharadaMl;
	if (unidad === 'cucharadita') return medidas.cucharaditaMl;
	return null;
}

export function cantidadEnBase(
	cantidad: number,
	unidad: Unidad,
	ingrediente: Ingrediente,
	medidas: Medidas = MEDIDAS_DE_FABRICA
): number | null {
	const ml = mililitrosDe(unidad, medidas);
	if (ml === null) {
		return familiaDe(unidad) === ingrediente.familia ? aUnidadBase(cantidad, unidad) : null;
	}
	if (ingrediente.familia === 'volumen') return cantidad * ml;
	if (ingrediente.familia === 'peso') {
		if (!ingrediente.gramosPorTaza || ingrediente.gramosPorTaza <= 0) return null;
		return (cantidad * ml * ingrediente.gramosPorTaza) / medidas.tazaMl;
	}
	return null;
}

export function unidadesPara(familia: FamiliaUnidad, uso: Medidas['uso']): Unidad[] {
	const deHoy = UNIDADES_DE_HOY[familia];
	if (familia === 'conteo' || uso === 'gramos') return deHoy;
	if (uso === 'tazas') return UNIDADES_DE_COCINA;
	return [...deHoy, ...UNIDADES_DE_COCINA];
}

export function pesoPropuestoDeTaza(nombre: string): number | null {
	const consulta = normalizar(nombre);
	if (!consulta) return null;
	if (PESOS_POR_TAZA[consulta] !== undefined) return PESOS_POR_TAZA[consulta];
	let mejor: string | null = null;
	for (const conocido of Object.keys(PESOS_POR_TAZA)) {
		if (consulta.startsWith(`${conocido} `) && (mejor === null || conocido.length > mejor.length))
			mejor = conocido;
	}
	return mejor === null ? null : PESOS_POR_TAZA[mejor];
}
