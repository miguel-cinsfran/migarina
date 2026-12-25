import { mismoNombre } from '$lib/dominio/buscar';
import { db as basePredeterminada, type BaseDeDatos, type RecetaGuardada } from '../db';
import { idNuevo, NombreRepetido } from './comun';

function validar(nombre: string, piezas: number, precioCentavos: number): string {
	const limpio = nombre.trim();
	if (!limpio) throw new Error('Escribe el nombre de la presentación');
	if (!Number.isInteger(piezas) || piezas <= 0)
		throw new Error('Las piezas deben ser un entero mayor que cero');
	if (!Number.isInteger(precioCentavos) || precioCentavos <= 0)
		throw new Error('El precio debe ser un entero mayor que cero');
	return limpio;
}

async function conReceta(
	base: BaseDeDatos,
	recetaId: string,
	cambiar: (receta: RecetaGuardada) => RecetaGuardada
): Promise<void> {
	await base.transaction('rw', base.recetas, async () => {
		const receta = await base.recetas.get(recetaId);
		if (!receta) throw new Error(`No existe la receta ${recetaId}`);
		await base.recetas.put(cambiar(receta));
	});
}

export async function agregarPresentacion(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string,
	nombre: string,
	piezas: number,
	precioCentavos: number
): Promise<string> {
	const limpio = validar(nombre, piezas, precioCentavos);
	const id = idNuevo();
	await conReceta(base, recetaId, (receta) => {
		const actuales = receta.presentaciones ?? [];
		if (actuales.some((presentacion) => mismoNombre(presentacion.nombre, limpio)))
			throw new NombreRepetido();
		return {
			...receta,
			presentaciones: [...actuales, { id, nombre: limpio, piezas, precioCentavos }]
		};
	});
	return id;
}

export async function cambiarPresentacion(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string,
	presentacionId: string,
	nombre: string,
	piezas: number,
	precioCentavos: number
): Promise<void> {
	const limpio = validar(nombre, piezas, precioCentavos);
	await conReceta(base, recetaId, (receta) => {
		const actuales = receta.presentaciones ?? [];
		if (!actuales.some((presentacion) => presentacion.id === presentacionId))
			throw new Error(`No existe la presentación ${presentacionId}`);
		if (
			actuales.some(
				(presentacion) =>
					presentacion.id !== presentacionId && mismoNombre(presentacion.nombre, limpio)
			)
		)
			throw new NombreRepetido();
		return {
			...receta,
			presentaciones: actuales.map((presentacion) =>
				presentacion.id === presentacionId
					? { ...presentacion, nombre: limpio, piezas, precioCentavos }
					: presentacion
			)
		};
	});
}

export async function quitarPresentacion(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string,
	presentacionId: string
): Promise<void> {
	await conReceta(base, recetaId, (receta) => ({
		...receta,
		presentaciones: (receta.presentaciones ?? []).filter(
			(presentacion) => presentacion.id !== presentacionId
		)
	}));
}
