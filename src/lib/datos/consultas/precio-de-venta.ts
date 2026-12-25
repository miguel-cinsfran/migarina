import {
	db as basePredeterminada,
	type BaseDeDatos,
	type Mercancia,
	type RecetaGuardada
} from '../db';

export interface DatosDePrecio {
	recargoPorciento: number | null;
	precioFijoCentavos: number | null;
}

export async function guardarPrecioDeReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string,
	datos: DatosDePrecio
): Promise<void> {
	const receta = await base.recetas.get(recetaId);
	if (!receta) throw new Error(`No existe la receta ${recetaId}`);
	const actualizada: RecetaGuardada = { ...receta, recargoPorciento: datos.recargoPorciento };
	if (datos.precioFijoCentavos === null) delete actualizada.precioFijoCentavos;
	else actualizada.precioFijoCentavos = datos.precioFijoCentavos;
	await base.recetas.put(actualizada);
}

export async function guardarPrecioDeMercancia(
	base: BaseDeDatos = basePredeterminada,
	mercanciaId: string,
	datos: DatosDePrecio
): Promise<void> {
	const mercancia = await base.mercancias.get(mercanciaId);
	if (!mercancia) throw new Error(`No existe la mercancía ${mercanciaId}`);
	const actualizada: Mercancia = { ...mercancia, recargoPorciento: datos.recargoPorciento };
	if (datos.precioFijoCentavos === null) delete actualizada.precioFijoCentavos;
	else actualizada.precioFijoCentavos = datos.precioFijoCentavos;
	await base.mercancias.put(actualizada);
}
