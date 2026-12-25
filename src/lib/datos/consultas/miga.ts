import { aCentavos } from '$lib/dominio/dinero';
import { estadoDeMascota, type EstadoMascota } from '$lib/dominio/mascota';
import {
	type ConteosMiga,
	type ProximaEntrega,
	type SeccionMiga,
	proximaEntrega,
	situacionDeIngredientes,
	type SituacionIngredientes,
	situacionDeMercancias,
	type SituacionMercancias,
	situacionDeRecetas,
	type SituacionRecetas,
	ultimoPrecioAnotado
} from '$lib/dominio/miga';
import type { Moneda } from '$lib/dominio/tipos';
import { db as basePredeterminada, type BaseDeDatos } from '../db';
import { obtenerAjustes } from './ajustes';
import { listarMercanciasConCosto } from './mercancias';
import { listarPedidos } from './pedidos';

export type DatosDeMiga =
	| { seccion: 'inicio'; estado: EstadoMascota; moneda: Moneda }
	| { seccion: 'pedidos'; situacion: ProximaEntrega | null }
	| { seccion: 'ingredientes'; situacion: SituacionIngredientes }
	| { seccion: 'recetas'; situacion: SituacionRecetas }
	| { seccion: 'mercancias'; situacion: SituacionMercancias; moneda: Moneda }
	| { seccion: 'compras'; situacion: { nombre: string; dias: number } | null }
	| { seccion: 'ajustes'; situacion: ConteosMiga };

export async function leerDatosDeMiga(
	seccion: SeccionMiga,
	base: BaseDeDatos = basePredeterminada,
	ahora = Date.now()
): Promise<DatosDeMiga> {
	if (seccion === 'inicio') {
		const [pedidos, ajustes] = await Promise.all([listarPedidos(base), obtenerAjustes(base)]);
		return { seccion, estado: estadoDeMascota(pedidos, ahora), moneda: ajustes.moneda };
	}
	if (seccion === 'pedidos') {
		return { seccion, situacion: proximaEntrega(await listarPedidos(base), ahora) };
	}
	if (seccion === 'ingredientes') {
		const [ingredientes, cambios] = await Promise.all([
			base.ingredientes.toArray(),
			base.cambiosDePrecio.toArray()
		]);
		const ultimoPorIngrediente = new Map<string, number>();
		for (const cambio of cambios) {
			const anterior = ultimoPorIngrediente.get(cambio.ingredienteId);
			if (anterior === undefined || cambio.fecha > anterior) {
				ultimoPorIngrediente.set(cambio.ingredienteId, cambio.fecha);
			}
		}
		const datos: { nombre: string; ultimoPrecio: number }[] = [];
		for (const ingrediente of ingredientes) {
			const ultimoPrecio: number | undefined =
				ultimoPorIngrediente.get(ingrediente.id) ?? ingrediente.creadoEn;
			if (ultimoPrecio !== undefined) {
				datos.push({ nombre: ingrediente.nombre, ultimoPrecio });
			}
		}
		return { seccion, situacion: situacionDeIngredientes(datos, ahora) };
	}
	if (seccion === 'recetas') {
		const [recetas, lineas] = await Promise.all([
			base.recetas.toArray(),
			base.lineasDeReceta.toArray()
		]);
		const lineasPorReceta = new Map<string, number>();
		for (const linea of lineas) {
			lineasPorReceta.set(linea.recetaId, (lineasPorReceta.get(linea.recetaId) ?? 0) + 1);
		}
		const datos = recetas.map((receta) => ({
			nombre: receta.nombre,
			lineas: lineasPorReceta.get(receta.id) ?? 0
		}));
		return { seccion, situacion: situacionDeRecetas(datos) };
	}
	if (seccion === 'mercancias') {
		const [mercancias, ajustes] = await Promise.all([
			listarMercanciasConCosto(base),
			obtenerAjustes(base)
		]);
		const datos = mercancias.map((mercancia) => ({
			nombre: mercancia.nombre,
			gananciaCentavos: mercancia.gananciaCc === null ? null : aCentavos(mercancia.gananciaCc)
		}));
		return { seccion, situacion: situacionDeMercancias(datos), moneda: ajustes.moneda };
	}
	if (seccion === 'compras') {
		const [ingredientes, cambios] = await Promise.all([
			base.ingredientes.toArray(),
			base.cambiosDePrecio.toArray()
		]);
		const nombres = new Map(
			ingredientes.map((ingrediente) => [ingrediente.id, ingrediente.nombre])
		);
		const validos: { nombre: string; fecha: number }[] = [];
		for (const cambio of cambios) {
			const nombre = nombres.get(cambio.ingredienteId);
			if (nombre !== undefined) validos.push({ nombre, fecha: cambio.fecha });
		}
		return { seccion, situacion: ultimoPrecioAnotado(validos, ahora) };
	}
	const [ingredientes, recetas, mercancias, pedidos] = await Promise.all([
		base.ingredientes.count(),
		base.recetas.count(),
		base.mercancias.count(),
		base.pedidos.count()
	]);
	return { seccion, situacion: { ingredientes, recetas, mercancias, pedidos } };
}
