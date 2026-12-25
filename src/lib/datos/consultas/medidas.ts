import type { Medidas } from '$lib/dominio/tipos';
import { db as basePredeterminada, type BaseDeDatos } from '../db';
import { guardarAjustes } from './ajustes';
import { listarRecetasConPrecio, type RecetaConPrecio } from './recetas';

function recetasQueCambiaron(antes: RecetaConPrecio[], despues: RecetaConPrecio[]): number {
	const previo = new Map(antes.map((receta) => [receta.id, receta]));
	return despues.filter((receta) => {
		const anterior = previo.get(receta.id);
		return (
			anterior === undefined ||
			anterior.precioPiezaCentavos !== receta.precioPiezaCentavos ||
			anterior.gananciaPiezaCc !== receta.gananciaPiezaCc
		);
	}).length;
}

export async function guardarMedidas(
	base: BaseDeDatos = basePredeterminada,
	medidas: Medidas
): Promise<number> {
	const antes = await listarRecetasConPrecio(base);
	await guardarAjustes(base, { medidas });
	const despues = await listarRecetasConPrecio(base);
	return recetasQueCambiaron(antes, despues);
}

export async function guardarPesoDeTaza(
	base: BaseDeDatos = basePredeterminada,
	ingredienteId: string,
	gramos: number
): Promise<number> {
	const ingrediente = await base.ingredientes.get(ingredienteId);
	if (!ingrediente) throw new Error(`No existe el ingrediente ${ingredienteId}`);
	const antes = await listarRecetasConPrecio(base);
	await base.ingredientes.put({ ...ingrediente, gramosPorTaza: gramos });
	const despues = await listarRecetasConPrecio(base);
	return recetasQueCambiaron(antes, despues);
}
