import { entradasDeCompra } from '$lib/dominio/recetas-dentro';
import {
	necesidadesDeCompra,
	type NecesidadesDeCompra,
	tandasParaPiezas
} from '$lib/dominio/mercado';
import { piezasDeLinea } from '$lib/dominio/presentaciones';
import type { Receta } from '$lib/dominio/tipos';
import { db as basePredeterminada, type BaseDeDatos } from '../db';
import { obtenerAjustes } from './ajustes';
import { lineasPorReceta as agruparLineasPorReceta } from './recetas-dentro';

export interface PedidoDeMercado {
	recetaId: string;
	tandas: number;
}

export interface TandasPendientes {
	recetaId: string;
	nombre: string;
	piezas: number;
	piezasPorTanda: number;
	tandas: number;
}

export type MercanciaDePedido = { refId: string; nombre: string; cantidad: number };

export async function listaDelMercado(
	base: BaseDeDatos = basePredeterminada,
	pedidos: PedidoDeMercado[]
): Promise<NecesidadesDeCompra> {
	const [recetasGuardadas, lineasGuardadas, ingredientes, ajustes] = await Promise.all([
		base.recetas.toArray(),
		base.lineasDeReceta.toArray(),
		base.ingredientes.toArray(),
		obtenerAjustes(base)
	]);
	const recetas = new Map<string, Receta>(recetasGuardadas.map((receta) => [receta.id, receta]));
	const porReceta = agruparLineasPorReceta(lineasGuardadas);
	const entradas = pedidos.flatMap((pedido) =>
		entradasDeCompra(pedido.recetaId, pedido.tandas, recetas, porReceta, ajustes.medidas)
	);
	return necesidadesDeCompra(
		entradas,
		new Map(ingredientes.map((ing) => [ing.id, ing])),
		ajustes.medidas
	);
}

export async function tandasDePedidosPendientes(
	base: BaseDeDatos = basePredeterminada
): Promise<TandasPendientes[]> {
	const pendientes = await base.pedidos.where('estado').equals('pendiente').toArray();
	if (pendientes.length === 0) return [];
	const idsPendientes = new Set(pendientes.map((pedido) => pedido.id));
	const lineas = await base.lineasDePedido.toArray();
	const piezasPorReceta = new Map<string, number>();
	for (const linea of lineas) {
		if (linea.tipo !== 'receta') continue;
		if (!idsPendientes.has(linea.pedidoId)) continue;
		piezasPorReceta.set(
			linea.refId,
			(piezasPorReceta.get(linea.refId) ?? 0) + piezasDeLinea(linea)
		);
	}
	const recetas = await base.recetas.bulkGet([...piezasPorReceta.keys()]);
	const resultado: TandasPendientes[] = [];
	recetas.forEach((receta, indice) => {
		if (!receta) return;
		const recetaId = [...piezasPorReceta.keys()][indice];
		const piezas = piezasPorReceta.get(recetaId) ?? 0;
		resultado.push({
			recetaId,
			nombre: receta.nombre,
			piezas,
			piezasPorTanda: receta.piezas,
			tandas: tandasParaPiezas(piezas, receta.piezas)
		});
	});
	return resultado.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export async function mercanciasDePedidosPendientes(
	base: BaseDeDatos = basePredeterminada
): Promise<MercanciaDePedido[]> {
	const pendientes = await base.pedidos.where('estado').equals('pendiente').toArray();
	if (pendientes.length === 0) return [];
	const idsPendientes = new Set(pendientes.map((pedido) => pedido.id));
	const lineas = await base.lineasDePedido.toArray();
	const porMercancia = new Map<string, MercanciaDePedido>();
	for (const linea of lineas) {
		if (linea.tipo !== 'mercancia' || !idsPendientes.has(linea.pedidoId)) continue;
		const actual = porMercancia.get(linea.refId);
		if (actual) actual.cantidad += linea.cantidad;
		else
			porMercancia.set(linea.refId, {
				refId: linea.refId,
				nombre: linea.nombre,
				cantidad: linea.cantidad
			});
	}
	return [...porMercancia.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
}
