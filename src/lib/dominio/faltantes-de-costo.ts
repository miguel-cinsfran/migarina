import type { FamiliaUnidad, Unidad } from './tipos';

export type LineaParaFaltante = {
	ingredienteId: string;
	nombre: string;
	familia: FamiliaUnidad;
	gramosPorTaza?: number;
	unidad: Unidad;
};

export type FaltantesDeCosto = {
	sinPesoDeTaza: string[];
	sinCosto: string[];
};

export function faltantesDeCosto(
	lineas: LineaParaFaltante[],
	faltantes: string[]
): FaltantesDeCosto {
	const sinPesoDeTaza: string[] = [];
	const sinCosto: string[] = [];
	const vistos = new Set<string>();
	for (const ingredienteId of faltantes) {
		const delIngrediente = lineas.filter((item) => item.ingredienteId === ingredienteId);
		const nombre = delIngrediente.find((item) => item.nombre)?.nombre;
		if (!nombre || vistos.has(nombre)) continue;
		const vaEnTaza = delIngrediente.some(
			(linea) =>
				(linea.unidad === 'taza' ||
					linea.unidad === 'cucharada' ||
					linea.unidad === 'cucharadita') &&
				linea.familia === 'peso' &&
				linea.gramosPorTaza === undefined
		);
		if (vaEnTaza) sinPesoDeTaza.push(nombre);
		else sinCosto.push(nombre);
		vistos.add(nombre);
	}
	return { sinPesoDeTaza, sinCosto };
}
