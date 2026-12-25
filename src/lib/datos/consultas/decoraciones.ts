import type { Decoracion } from '$lib/dominio/tipos';
import { db as basePredeterminada, type DecoracionGuardada, type BaseDeDatos } from '../db';
import { idNuevo, verificarNombre } from './comun';

export type DatosDeDecoracion = Omit<Decoracion, 'id'> & { creadoEn?: number };

export async function crearDecoracion(
	base: BaseDeDatos = basePredeterminada,
	datos: DatosDeDecoracion
): Promise<string> {
	const id = idNuevo();
	await base.transaction('rw', base.decoraciones, async () => {
		await verificarNombre(base.decoraciones, datos.nombre);
		await base.decoraciones.add({ ...datos, id, creadoEn: datos.creadoEn ?? Date.now() });
	});
	return id;
}

export async function listarDecoraciones(
	base: BaseDeDatos = basePredeterminada
): Promise<DecoracionGuardada[]> {
	const decoraciones = await base.decoraciones.toArray();
	return decoraciones.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export async function obtenerDecoracion(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<DecoracionGuardada | undefined> {
	return base.decoraciones.get(id);
}

export async function actualizarDecoracion(
	base: BaseDeDatos = basePredeterminada,
	id: string,
	datos: DatosDeDecoracion
): Promise<void> {
	const decoracion = await base.decoraciones.get(id);
	if (!decoracion) throw new Error(`No existe la decoración ${id}`);
	await base.transaction('rw', base.decoraciones, async () => {
		if (datos.nombre !== decoracion.nombre)
			await verificarNombre(base.decoraciones, datos.nombre, id);
		await base.decoraciones.put({ ...datos, id, creadoEn: decoracion.creadoEn });
	});
}

export async function recetasQueUsanDecoracion(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<string[]> {
	const marcas = await base.decoracionesDeReceta.where('decoracionId').equals(id).toArray();
	const ids = [...new Set(marcas.map((marca) => marca.recetaId))];
	const recetas = await base.recetas.bulkGet(ids);
	const nombres = recetas.filter((receta) => receta !== undefined).map((receta) => receta.nombre);
	return nombres.sort((a, b) => a.localeCompare(b));
}

export interface RecetaConDecoracion {
	recetaId: string;
	nombre: string;
	piezas: number;
}

export async function recetasConDecoracion(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<RecetaConDecoracion[]> {
	const marcas = await base.decoracionesDeReceta.where('decoracionId').equals(id).toArray();
	const recetas = await base.recetas.bulkGet(marcas.map((marca) => marca.recetaId));
	return recetas
		.filter((receta) => receta !== undefined)
		.map((receta) => ({ recetaId: receta.id, nombre: receta.nombre, piezas: receta.piezas }))
		.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export async function eliminarDecoracion(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<void> {
	const decoracion = await base.decoraciones.get(id);
	if (!decoracion) throw new Error(`No existe la decoración ${id}`);
	const nombres = await recetasQueUsanDecoracion(base, id);
	if (nombres.length > 0) {
		throw new Error(
			`No se puede eliminar ${decoracion.nombre} porque la usan estas recetas: ` +
				`${nombres.join(', ')}. Quítala primero de esas recetas.`
		);
	}
	await base.transaction('rw', base.decoraciones, base.decoracionesDeReceta, async () => {
		const marcas = await base.decoracionesDeReceta.where('decoracionId').equals(id).toArray();
		for (const marca of marcas) {
			await base.decoracionesDeReceta.delete(marca.id);
		}
		await base.decoraciones.delete(id);
	});
}

export async function listarDecoracionesDeReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string
): Promise<{ decoracionId: string; nombre: string; precioCentavos: number }[]> {
	const marcas = await base.decoracionesDeReceta.where('recetaId').equals(recetaId).toArray();
	const decoraciones = await base.decoraciones.bulkGet(marcas.map((marca) => marca.decoracionId));
	return decoraciones
		.filter((decoracion) => decoracion !== undefined)
		.map((decoracion) => ({
			decoracionId: decoracion.id,
			nombre: decoracion.nombre,
			precioCentavos: decoracion.precioCentavos
		}))
		.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export async function marcarDecoracionDeReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string,
	decoracionId: string,
	marcada: boolean
): Promise<void> {
	const marcas = await base.decoracionesDeReceta.where('recetaId').equals(recetaId).toArray();
	const existente = marcas.find((marca) => marca.decoracionId === decoracionId);
	if (!marcada) {
		if (existente) await base.decoracionesDeReceta.delete(existente.id);
		return;
	}
	await base.transaction(
		'rw',
		base.recetas,
		base.decoraciones,
		base.decoracionesDeReceta,
		async () => {
			const receta = await base.recetas.get(recetaId);
			if (!receta) throw new Error(`No existe la receta ${recetaId}`);
			const decoracion = await base.decoraciones.get(decoracionId);
			if (!decoracion) throw new Error(`No existe la decoración ${decoracionId}`);
			if (!existente)
				await base.decoracionesDeReceta.add({ id: idNuevo(), recetaId, decoracionId });
		}
	);
}
