import { incluye } from '$lib/dominio/recetas-dentro';
import type { CadaDeGasto, FamiliaUnidad, LineaDeReceta, Receta, Unidad } from '$lib/dominio/tipos';
import { familiaDe } from '$lib/dominio/unidades';
import { M } from '$lib/mensajes/ui';
import {
	db as basePredeterminada,
	type GastoDeRecetaGuardado,
	type BaseDeDatos,
	type RecetaGuardada
} from '../db';
import { idNuevo, porTurno, turnoNuevo, verificarNombre } from './comun';
import { lineasPorReceta as agruparLineasPorReceta, recetasQueUsanReceta } from './recetas-dentro';
import { calcularResumenDeReceta, cargarDatosDeRecetas } from './resumen-de-receta';

export {
	calcularResumenDeReceta,
	costoDeReceta,
	type DatosParaResumen,
	type ResumenDeReceta
} from './resumen-de-receta';

export type DatosDeReceta = Omit<
	Receta,
	'id' | 'recargoPorciento' | 'precioFijoCentavos' | 'rinde'
> & {
	recargoPorciento?: number | null;
	precioFijoCentavos?: number;
	rinde?: Receta['rinde'] | null;
	creadoEn?: number;
};

export async function crearReceta(
	base: BaseDeDatos = basePredeterminada,
	datos: DatosDeReceta
): Promise<string> {
	const id = idNuevo();
	await base.transaction('rw', base.recetas, async () => {
		await verificarNombre(base.recetas, datos.nombre);
		await base.recetas.add({
			...datos,
			piezas: datos.soloDentro ? 1 : datos.piezas,
			rinde: datos.rinde ?? undefined,
			recargoPorciento: datos.recargoPorciento ?? null,
			id,
			creadoEn: datos.creadoEn ?? Date.now()
		});
	});
	return id;
}

export async function listarRecetas(
	base: BaseDeDatos = basePredeterminada
): Promise<RecetaGuardada[]> {
	const recetas = await base.recetas.toArray();
	return recetas
		.map((receta) => ({ ...receta, preparacion: receta.preparacion ?? '' }))
		.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export type RecetaConPrecio = RecetaGuardada & {
	precioPiezaCentavos: number | null;
	gananciaPiezaCc: number | null;
	costoTandaConocidoCc?: number | null;
};

export function seVende(receta: Receta): boolean {
	return !receta.soloDentro;
}

export async function listarRecetasConPrecio(
	base: BaseDeDatos = basePredeterminada
): Promise<RecetaConPrecio[]> {
	const datos = await cargarDatosDeRecetas(base);
	const costosDeTanda = new Map<string, number | null>();

	return [...datos.recetas.values()]
		.sort((a, b) => a.nombre.localeCompare(b.nombre))
		.map((receta) => {
			const lineas = datos.lineasPorReceta.get(receta.id) ?? [];
			const resumen = calcularResumenDeReceta({
				receta,
				lineas,
				ingredientes: datos.ingredientes,
				gastos: datos.gastosPorReceta.get(receta.id) ?? [],
				decoraciones: datos.decoracionesPorReceta.get(receta.id) ?? [],
				ajustes: datos.ajustes,
				recetas: datos.recetas,
				lineasPorReceta: datos.lineasPorReceta,
				gastosPorReceta: datos.gastosPorReceta,
				decoracionesPorReceta: datos.decoracionesPorReceta,
				costosDeTanda
			});
			return {
				...receta,
				precioPiezaCentavos: resumen.precioPiezaCentavos,
				gananciaPiezaCc: resumen.gananciaPiezaCc,
				...(receta.soloDentro
					? {
							costoTandaConocidoCc:
								lineas.length > 0 && resumen.faltantes.length === 0 ? resumen.totalCc : null
						}
					: {})
			};
		});
}

export async function obtenerReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string
): Promise<RecetaGuardada | undefined> {
	const receta = await base.recetas.get(recetaId);
	if (!receta) return undefined;
	// Una receta guardada antes de este cambio no trae el campo.
	return { ...receta, preparacion: receta.preparacion ?? '' };
}

export async function actualizarReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string,
	datos: DatosDeReceta
): Promise<void> {
	const receta = await base.recetas.get(recetaId);
	if (!receta) throw new Error(`No existe la receta ${recetaId}`);
	await base.transaction('rw', base.recetas, async () => {
		if (datos.nombre !== receta.nombre) await verificarNombre(base.recetas, datos.nombre, recetaId);
		const { rinde, ...resto } = datos;
		await base.recetas.put({
			...resto,
			id: recetaId,
			piezas: datos.soloDentro ? 1 : datos.piezas,
			creadoEn: receta.creadoEn,
			recargoPorciento: receta.recargoPorciento,
			...(rinde === undefined && receta.rinde !== undefined ? { rinde: receta.rinde } : {}),
			...(rinde ? { rinde } : {}),
			...(receta.precioFijoCentavos !== undefined
				? { precioFijoCentavos: receta.precioFijoCentavos }
				: {}),
			...(receta.presentaciones !== undefined ? { presentaciones: receta.presentaciones } : {})
		});
	});
}

export async function eliminarReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string
): Promise<void> {
	const usadaPor = await recetasQueUsanReceta(base, recetaId);
	if (usadaPor.length > 0) throw new Error(M.recetasDentro.errorBorrarReceta(usadaPor));
	await base.transaction(
		'rw',
		base.recetas,
		base.lineasDeReceta,
		base.gastosDeReceta,
		base.decoracionesDeReceta,
		async () => {
			await base.lineasDeReceta.where('recetaId').equals(recetaId).delete();
			await base.gastosDeReceta.where('recetaId').equals(recetaId).delete();
			await base.decoracionesDeReceta.where('recetaId').equals(recetaId).delete();
			await base.recetas.delete(recetaId);
		}
	);
}

export interface LineaConIngrediente {
	id: string;
	ingredienteId: string;
	nombre: string;
	familia: FamiliaUnidad;
	gramosPorTaza?: number;
	cantidad: number;
	unidad: Unidad;
	esReceta?: true;
}

export async function listarLineas(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string
): Promise<LineaConIngrediente[]> {
	const lineas = (await base.lineasDeReceta.where('recetaId').equals(recetaId).toArray()).sort(
		porTurno
	);
	const [ingredientes, recetas] = await Promise.all([
		base.ingredientes.bulkGet(
			lineas.filter((linea) => !linea.esReceta).map((l) => l.ingredienteId)
		),
		base.recetas.bulkGet(lineas.filter((linea) => linea.esReceta).map((l) => l.ingredienteId))
	]);
	let indiceIngrediente = 0;
	let indiceReceta = 0;
	return lineas.map((linea) => {
		if (linea.esReceta) {
			const receta = recetas[indiceReceta++];
			const familia = receta?.rinde ? (familiaDe(receta.rinde.unidad) ?? 'peso') : 'peso';
			return {
				id: linea.id,
				ingredienteId: linea.ingredienteId,
				nombre: receta ? M.recetasDentro.opcionDeReceta(receta.nombre) : '',
				familia,
				cantidad: linea.cantidad,
				unidad: linea.unidad,
				esReceta: true
			};
		}
		const ingrediente = ingredientes[indiceIngrediente++];
		return {
			id: linea.id,
			ingredienteId: linea.ingredienteId,
			nombre: ingrediente?.nombre ?? '',
			familia: ingrediente?.familia ?? 'peso',
			gramosPorTaza: ingrediente?.gramosPorTaza,
			cantidad: linea.cantidad,
			unidad: linea.unidad
		};
	});
}

export async function agregarLinea(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string,
	ingredienteId: string,
	cantidad: number,
	unidad: LineaDeReceta['unidad'],
	ahora = Date.now(),
	gramosPorTaza?: number,
	esReceta?: true
): Promise<string> {
	const id = idNuevo();
	const tablas =
		gramosPorTaza === undefined ? [base.lineasDeReceta] : [base.lineasDeReceta, base.ingredientes];
	await base.transaction('rw', tablas, async () => {
		if (esReceta) {
			const todas = await base.lineasDeReceta.toArray();
			const porReceta = agruparLineasPorReceta(todas);
			if (ingredienteId === recetaId || incluye(ingredienteId, recetaId, porReceta)) {
				throw new Error('Una receta no puede llevar a otra que la incluya');
			}
		}
		const existentes = await base.lineasDeReceta.where('recetaId').equals(recetaId).toArray();
		if (gramosPorTaza !== undefined) {
			const ingrediente = await base.ingredientes.get(ingredienteId);
			if (ingrediente) await base.ingredientes.put({ ...ingrediente, gramosPorTaza });
		}
		await base.lineasDeReceta.add({
			id,
			recetaId,
			ingredienteId,
			cantidad,
			unidad,
			...(esReceta ? { esReceta: true } : {}),
			creadoEn: turnoNuevo(existentes, ahora)
		});
	});
	return id;
}

export async function cambiarLinea(
	base: BaseDeDatos = basePredeterminada,
	lineaId: string,
	cantidad: number,
	unidad: Unidad,
	gramosPorTaza?: number
): Promise<void> {
	const tablas =
		gramosPorTaza === undefined ? [base.lineasDeReceta] : [base.lineasDeReceta, base.ingredientes];
	await base.transaction('rw', tablas, async () => {
		const linea = await base.lineasDeReceta.get(lineaId);
		if (!linea) throw new Error(`No existe la línea ${lineaId}`);
		await base.lineasDeReceta.put({ ...linea, cantidad, unidad });
		if (gramosPorTaza !== undefined) {
			const ingrediente = await base.ingredientes.get(linea.ingredienteId);
			if (ingrediente) await base.ingredientes.put({ ...ingrediente, gramosPorTaza });
		}
	});
}

export async function eliminarLinea(
	base: BaseDeDatos = basePredeterminada,
	lineaId: string
): Promise<void> {
	await base.lineasDeReceta.delete(lineaId);
}

export async function agregarGastoDeReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string,
	concepto: string,
	montoCentavos: number,
	cada: CadaDeGasto = 'tanda',
	ahora = Date.now()
): Promise<string> {
	const id = idNuevo();
	await base.transaction('rw', base.gastosDeReceta, async () => {
		const existentes = await base.gastosDeReceta.where('recetaId').equals(recetaId).toArray();
		await base.gastosDeReceta.add({
			id,
			recetaId,
			concepto,
			montoCentavos,
			cada,
			creadoEn: turnoNuevo(existentes, ahora)
		});
	});
	return id;
}

export async function cambiarGastoDeReceta(
	base: BaseDeDatos = basePredeterminada,
	gastoId: string,
	concepto: string,
	montoCentavos: number,
	cada: CadaDeGasto
): Promise<void> {
	const gasto = await base.gastosDeReceta.get(gastoId);
	if (!gasto) throw new Error(`No existe el gasto ${gastoId}`);
	await base.gastosDeReceta.put({ ...gasto, concepto, montoCentavos, cada });
}

export async function eliminarGastoDeReceta(
	base: BaseDeDatos = basePredeterminada,
	gastoId: string
): Promise<void> {
	await base.gastosDeReceta.delete(gastoId);
}

export async function listarGastosDeReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string
): Promise<GastoDeRecetaGuardado[]> {
	const gastos = await base.gastosDeReceta.where('recetaId').equals(recetaId).toArray();
	return gastos.sort(porTurno);
}
