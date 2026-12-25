import { cambioDePrecioPorciento } from '$lib/dominio/costos';
import { cantidadEnBase } from '$lib/dominio/medidas';
import { incluye } from '$lib/dominio/recetas-dentro';
import type { FamiliaUnidad, Ingrediente, Unidad } from '$lib/dominio/tipos';
import { type CambioDePrecio, db as basePredeterminada, type BaseDeDatos } from '../db';
import { obtenerAjustes } from './ajustes';
import { idNuevo, verificarNombre } from './comun';
import { costoDeReceta } from './recetas';
import { lineasPorReceta as agruparLineasPorReceta } from './recetas-dentro';

export type DatosDeIngrediente = Omit<Ingrediente, 'id'> & { creadoEn?: number };

export async function crearIngrediente(
	base: BaseDeDatos = basePredeterminada,
	datos: DatosDeIngrediente
): Promise<string> {
	const id = idNuevo();
	const creadoEn = datos.creadoEn ?? Date.now();
	// El historial arranca con el precio de alta: si no, al anotar el primer
	// precio nuevo se pierde el original, que ya no queda en ningun lado.
	await base.transaction('rw', base.ingredientes, base.cambiosDePrecio, async () => {
		await verificarNombre(base.ingredientes, datos.nombre);
		await base.ingredientes.add({ ...datos, id, creadoEn });
		await base.cambiosDePrecio.add({
			id: idNuevo(),
			ingredienteId: id,
			precioCentavos: datos.precioCentavos,
			cantidadBase: datos.cantidadBase,
			fecha: creadoEn
		});
	});
	return id;
}

export async function listarIngredientes(
	base: BaseDeDatos = basePredeterminada
): Promise<Ingrediente[]> {
	const ingredientes = await base.ingredientes.toArray();
	return ingredientes.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export async function anotarPrecio(
	base: BaseDeDatos = basePredeterminada,
	ingredienteId: string,
	precioCentavos: number,
	cantidadBase: number,
	ahora = Date.now()
): Promise<void> {
	await base.transaction('rw', base.ingredientes, base.cambiosDePrecio, async () => {
		const ingrediente = await base.ingredientes.get(ingredienteId);
		if (!ingrediente) throw new Error(`No existe el ingrediente ${ingredienteId}`);

		await base.ingredientes.put({ ...ingrediente, precioCentavos, cantidadBase });
		await base.cambiosDePrecio.add({
			id: idNuevo(),
			ingredienteId,
			precioCentavos,
			cantidadBase,
			fecha: ahora
		});
	});
}

export async function historialDePrecios(
	base: BaseDeDatos = basePredeterminada,
	ingredienteId: string
): Promise<CambioDePrecio[]> {
	const historial = await base.cambiosDePrecio
		.where('ingredienteId')
		.equals(ingredienteId)
		.toArray();
	return historial.sort((a, b) => b.fecha - a.fecha);
}

async function actualizarPrecioDesdeHistorial(
	base: BaseDeDatos,
	ingredienteId: string
): Promise<void> {
	const ingrediente = await base.ingredientes.get(ingredienteId);
	if (!ingrediente) throw new Error(`No existe el ingrediente ${ingredienteId}`);
	const [reciente] = await historialDePrecios(base, ingredienteId);
	if (!reciente) throw new Error(`No queda ningún precio para ${ingrediente.nombre}`);
	await base.ingredientes.put({
		...ingrediente,
		precioCentavos: reciente.precioCentavos,
		cantidadBase: reciente.cantidadBase
	});
}

export async function corregirPrecio(
	base: BaseDeDatos = basePredeterminada,
	cambioId: string,
	precioCentavos: number,
	cantidadBase: number
): Promise<void> {
	await base.transaction('rw', base.ingredientes, base.cambiosDePrecio, async () => {
		const cambio = await base.cambiosDePrecio.get(cambioId);
		if (!cambio) throw new Error(`No existe el precio ${cambioId}`);
		await base.cambiosDePrecio.put({ ...cambio, precioCentavos, cantidadBase });
		await actualizarPrecioDesdeHistorial(base, cambio.ingredienteId);
	});
}

export async function quitarPrecio(
	base: BaseDeDatos = basePredeterminada,
	cambioId: string
): Promise<void> {
	await base.transaction('rw', base.ingredientes, base.cambiosDePrecio, async () => {
		const cambio = await base.cambiosDePrecio.get(cambioId);
		if (!cambio) throw new Error(`No existe el precio ${cambioId}`);
		await base.cambiosDePrecio.delete(cambioId);
		await actualizarPrecioDesdeHistorial(base, cambio.ingredienteId);
	});
}

export interface RecetaConCantidadDeIngrediente {
	recetaId: string;
	nombre: string;
	cantidades: { cantidad: number; unidad: Unidad }[];
}

export async function recetasConCantidadDeIngrediente(
	base: BaseDeDatos = basePredeterminada,
	ingredienteId: string
): Promise<RecetaConCantidadDeIngrediente[]> {
	const lineas = await base.lineasDeReceta.where('ingredienteId').equals(ingredienteId).toArray();
	const recetas = await base.recetas.bulkGet(lineas.map((linea) => linea.recetaId));
	const porId = new Map(
		recetas.filter((receta) => receta !== undefined).map((receta) => [receta.id, receta.nombre])
	);
	const agrupadas = new Map<string, RecetaConCantidadDeIngrediente>();
	for (const linea of lineas) {
		const nombre = porId.get(linea.recetaId);
		if (nombre === undefined) continue;
		const fila = agrupadas.get(linea.recetaId) ?? {
			recetaId: linea.recetaId,
			nombre,
			cantidades: []
		};
		fila.cantidades.push({ cantidad: linea.cantidad, unidad: linea.unidad });
		agrupadas.set(linea.recetaId, fila);
	}
	const [ingrediente, ajustes] = await Promise.all([
		base.ingredientes.get(ingredienteId),
		obtenerAjustes(base)
	]);
	const enBase = (cantidad: { cantidad: number; unidad: Unidad }): number | null =>
		ingrediente
			? cantidadEnBase(cantidad.cantidad, cantidad.unidad, ingrediente, ajustes.medidas)
			: null;
	const resultado = [...agrupadas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
	for (const fila of resultado)
		fila.cantidades.sort((a, b) => {
			const baseA = enBase(a);
			const baseB = enBase(b);
			if (baseA === null) return baseB === null ? 0 : 1;
			if (baseB === null) return -1;
			return baseA - baseB;
		});
	return resultado;
}

export async function renombrarIngrediente(
	base: BaseDeDatos = basePredeterminada,
	id: string,
	nombre: string
): Promise<void> {
	const ingrediente = await base.ingredientes.get(id);
	if (!ingrediente) throw new Error(`No existe el ingrediente ${id}`);
	await base.transaction('rw', base.ingredientes, async () => {
		if (nombre !== ingrediente.nombre) await verificarNombre(base.ingredientes, nombre, id);
		await base.ingredientes.put({ ...ingrediente, nombre });
	});
}

export async function recetasQueUsan(
	base: BaseDeDatos = basePredeterminada,
	ingredienteId: string
): Promise<string[]> {
	const lineas = await base.lineasDeReceta.where('ingredienteId').equals(ingredienteId).toArray();
	const ids = [...new Set(lineas.map((linea) => linea.recetaId))];
	const recetas = await base.recetas.bulkGet(ids);
	const nombres = recetas.filter((receta) => receta !== undefined).map((receta) => receta.nombre);
	return nombres.sort((a, b) => a.localeCompare(b));
}

export async function eliminarIngrediente(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<void> {
	const ingrediente = await base.ingredientes.get(id);
	if (!ingrediente) throw new Error(`No existe el ingrediente ${id}`);
	const nombres = await recetasQueUsan(base, id);
	if (nombres.length > 0) {
		throw new Error(
			`No se puede eliminar ${ingrediente.nombre} porque lo usan estas recetas: ${nombres.join(', ')}. Quítalo primero de esas recetas.`
		);
	}
	await base.transaction('rw', base.ingredientes, base.cambiosDePrecio, async () => {
		await base.cambiosDePrecio.where('ingredienteId').equals(id).delete();
		await base.ingredientes.delete(id);
	});
}

export interface PrecioDeComparacion {
	precioCentavos: number;
	cantidadBase: number;
}

export interface ImpactoEnReceta {
	nombre: string;
	precioAntesCentavos: number;
	precioDespuesCentavos: number;
	precioFijo: boolean;
	gananciaDespuesCc: number | null;
}

export interface ImpactoDePrecio {
	nombre: string;
	familia: FamiliaUnidad;
	antes: PrecioDeComparacion;
	despues: PrecioDeComparacion;
	porciento: number;
	recetas: ImpactoEnReceta[];
}

export async function anotarPrecioConImpacto(
	base: BaseDeDatos = basePredeterminada,
	ingredienteId: string,
	precioCentavos: number,
	cantidadBase: number,
	ahora = Date.now()
): Promise<ImpactoDePrecio> {
	const ingrediente = await base.ingredientes.get(ingredienteId);
	if (!ingrediente) throw new Error(`No existe el ingrediente ${ingredienteId}`);
	const antes = {
		precioCentavos: ingrediente.precioCentavos,
		cantidadBase: ingrediente.cantidadBase
	};
	const despues = { precioCentavos, cantidadBase };
	const porciento = cambioDePrecioPorciento(antes, despues);

	const todasLasLineas = await base.lineasDeReceta.toArray();
	const directas = [
		...new Set(
			todasLasLineas
				.filter((linea) => linea.ingredienteId === ingredienteId && !linea.esReceta)
				.map((linea) => linea.recetaId)
		)
	];
	const porReceta = agruparLineasPorReceta(todasLasLineas);
	const recetas = (await base.recetas.toArray()).filter(
		(receta) =>
			directas.includes(receta.id) || directas.some((id) => incluye(receta.id, id, porReceta))
	);
	const preciosAntes = new Map<string, { precio: number; gananciaCc: number | null }>();
	for (const receta of recetas) {
		const resumen = await costoDeReceta(base, receta.id);
		if (resumen.precioPiezaCentavos !== null)
			preciosAntes.set(receta.id, {
				precio: resumen.precioPiezaCentavos,
				gananciaCc: resumen.gananciaPiezaCc
			});
	}

	await anotarPrecio(base, ingredienteId, precioCentavos, cantidadBase, ahora);

	const impacto: ImpactoEnReceta[] = [];
	for (const receta of recetas) {
		const previo = preciosAntes.get(receta.id);
		if (previo === undefined) continue;
		const resumen = await costoDeReceta(base, receta.id);
		if (resumen.precioPiezaCentavos === null) continue;
		const precioFijo = receta.precioFijoCentavos !== undefined;
		if (precioFijo && resumen.gananciaPiezaCc === previo.gananciaCc) continue;
		impacto.push({
			nombre: receta.nombre,
			precioAntesCentavos: previo.precio,
			precioDespuesCentavos: resumen.precioPiezaCentavos,
			precioFijo,
			gananciaDespuesCc: resumen.gananciaPiezaCc
		});
	}
	impacto.sort((a, b) => a.nombre.localeCompare(b.nombre));
	return {
		nombre: ingrediente.nombre,
		familia: ingrediente.familia,
		antes,
		despues,
		porciento,
		recetas: impacto
	};
}
