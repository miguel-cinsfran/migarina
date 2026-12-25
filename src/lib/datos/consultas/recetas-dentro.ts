import { comoIngrediente, incluye } from '$lib/dominio/recetas-dentro';
import { unidadesPara } from '$lib/dominio/medidas';
import type { Ingrediente, LineaDeReceta, Unidad } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';
import { db as basePredeterminada, type BaseDeDatos, type LineaDeRecetaGuardada } from '../db';
import { obtenerAjustes } from './ajustes';

export function lineasPorReceta(lineas: LineaDeRecetaGuardada[]): Map<string, LineaDeReceta[]> {
	const porReceta = new Map<string, LineaDeReceta[]>();
	for (const { recetaId, ingredienteId, cantidad, unidad, esReceta } of lineas) {
		const lista = porReceta.get(recetaId) ?? [];
		lista.push({ ingredienteId, cantidad, unidad, ...(esReceta ? { esReceta: true } : {}) });
		porReceta.set(recetaId, lista);
	}
	return porReceta;
}

export type OpcionDeIngrediente = Ingrediente & {
	esReceta?: true;
	unidades?: Unidad[];
};

export async function recetasQueUsanReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string
): Promise<string[]> {
	const lineas = await base.lineasDeReceta.where('ingredienteId').equals(recetaId).toArray();
	const ids = [...new Set(lineas.filter((linea) => linea.esReceta).map((linea) => linea.recetaId))];
	const recetas = await base.recetas.bulkGet(ids);
	return recetas
		.filter((receta) => receta !== undefined)
		.map((receta) => receta.nombre)
		.sort((a, b) => a.localeCompare(b));
}

export async function opcionesDeIngredientes(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string
): Promise<OpcionDeIngrediente[]> {
	const [ingredientes, recetas, lineasGuardadas, ajustes] = await Promise.all([
		base.ingredientes.toArray(),
		base.recetas.toArray(),
		base.lineasDeReceta.toArray(),
		obtenerAjustes(base)
	]);
	const porReceta = lineasPorReceta(lineasGuardadas);
	const uso = ajustes.medidas?.uso ?? 'ambas';
	const deRecetas = recetas
		.filter(
			(receta) => receta.rinde && receta.id !== recetaId && !incluye(receta.id, recetaId, porReceta)
		)
		.sort((a, b) => a.nombre.localeCompare(b.nombre))
		.map((receta) => {
			const como = comoIngrediente(receta, 0);
			return {
				...como,
				nombre: M.recetasDentro.opcionDeReceta(receta.nombre),
				esReceta: true as const,
				unidades: unidadesPara(
					como.familia,
					como.familia === 'volumen' && uso !== 'gramos' ? 'ambas' : 'gramos'
				)
			};
		});
	return [...ingredientes.sort((a, b) => a.nombre.localeCompare(b.nombre)), ...deRecetas];
}
