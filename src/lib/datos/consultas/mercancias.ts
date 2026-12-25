import { costoUnitarioDeCompra, gananciaPorPieza, precioElegido } from '$lib/dominio/costos';
import type { GastoDeCompra } from '$lib/dominio/tipos';
import { db as basePredeterminada, type BaseDeDatos, type Mercancia } from '../db';
import { obtenerAjustes } from './ajustes';
import { idNuevo, verificarNombre } from './comun';

export interface MercanciaConCosto {
	id: string;
	nombre: string;
	recargoPorciento: number | null;
	cantidad: number | null;
	precioUnitarioCentavos: number | null;
	gastosCentavos: number;
	costoUnitarioCc: number | null;
	precioVentaCentavos: number | null;
	gananciaCc: number | null;
}

export async function crearMercancia(
	base: BaseDeDatos = basePredeterminada,
	nombre: string,
	recargoPorciento: number | null
): Promise<string> {
	const id = idNuevo();
	await base.transaction('rw', base.mercancias, async () => {
		await verificarNombre(base.mercancias, nombre);
		await base.mercancias.add({ id, nombre, recargoPorciento, creadoEn: Date.now() });
	});
	return id;
}

export async function registrarCompra(
	base: BaseDeDatos = basePredeterminada,
	mercanciaId: string,
	cantidad: number,
	precioUnitarioCentavos: number,
	gastos: GastoDeCompra[],
	ahora = Date.now()
): Promise<string> {
	const compraId = idNuevo();
	await base.transaction('rw', base.mercancias, base.compras, base.gastosDeCompra, async () => {
		const mercancia = await base.mercancias.get(mercanciaId);
		if (!mercancia) throw new Error(`No existe la mercancía ${mercanciaId}`);

		await base.compras.add({
			id: compraId,
			mercanciaId,
			cantidad,
			precioUnitarioCentavos,
			fecha: ahora
		});
		await base.gastosDeCompra.bulkAdd(
			gastos.map((gasto) => ({ ...gasto, id: idNuevo(), compraId }))
		);
	});
	return compraId;
}

export async function crearMercanciaConCompra(
	base: BaseDeDatos = basePredeterminada,
	datos: {
		nombre: string;
		recargoPorciento: number | null;
		cantidad: number;
		precioUnitarioCentavos: number;
		gastos: GastoDeCompra[];
	},
	ahora = Date.now()
): Promise<string> {
	return base.transaction('rw', base.mercancias, base.compras, base.gastosDeCompra, async () => {
		const id = await crearMercancia(base, datos.nombre, datos.recargoPorciento);
		await registrarCompra(
			base,
			id,
			datos.cantidad,
			datos.precioUnitarioCentavos,
			datos.gastos,
			ahora
		);
		return id;
	});
}

export async function cambiarCompra(
	base: BaseDeDatos = basePredeterminada,
	compraId: string,
	datos: {
		cantidad: number;
		precioUnitarioCentavos: number;
		gastos: GastoDeCompra[];
	}
): Promise<void> {
	await base.transaction('rw', base.compras, base.gastosDeCompra, async () => {
		const compra = await base.compras.get(compraId);
		if (!compra) throw new Error(`No existe la compra ${compraId}`);
		await base.compras.put({
			...compra,
			cantidad: datos.cantidad,
			precioUnitarioCentavos: datos.precioUnitarioCentavos
		});
		await base.gastosDeCompra.where('compraId').equals(compraId).delete();
		await base.gastosDeCompra.bulkAdd(
			datos.gastos.map((gasto) => ({ ...gasto, id: idNuevo(), compraId }))
		);
	});
}

export async function listarMercanciasConCosto(
	base: BaseDeDatos = basePredeterminada
): Promise<MercanciaConCosto[]> {
	const [mercancias, compras, gastos, ajustes] = await Promise.all([
		base.mercancias.toArray(),
		base.compras.toArray(),
		base.gastosDeCompra.toArray(),
		obtenerAjustes(base)
	]);
	const gastosPorCompra = new Map<string, GastoDeCompra[]>();
	for (const gasto of gastos) {
		const lista = gastosPorCompra.get(gasto.compraId) ?? [];
		lista.push({ concepto: gasto.concepto, montoCentavos: gasto.montoCentavos });
		gastosPorCompra.set(gasto.compraId, lista);
	}

	return mercancias
		.sort((a, b) => a.nombre.localeCompare(b.nombre))
		.map((mercancia: Mercancia) => {
			const compra = compras
				.filter((c) => c.mercanciaId === mercancia.id)
				.sort((a, b) => b.fecha - a.fecha)[0];
			const recargo = mercancia.recargoPorciento ?? ajustes.recargoPorciento;
			if (!compra) {
				return {
					id: mercancia.id,
					nombre: mercancia.nombre,
					recargoPorciento: mercancia.recargoPorciento,
					cantidad: null,
					precioUnitarioCentavos: null,
					gastosCentavos: 0,
					costoUnitarioCc: null,
					precioVentaCentavos: precioElegido({
						precioFijoCentavos: mercancia.precioFijoCentavos,
						costoCc: null,
						recargoPorciento: recargo,
						moneda: ajustes.moneda
					}),
					gananciaCc: null
				};
			}

			const gastosDeLaCompra = gastosPorCompra.get(compra.id) ?? [];
			const costoCc = costoUnitarioDeCompra(
				compra.precioUnitarioCentavos,
				compra.cantidad,
				gastosDeLaCompra
			);
			const precioVentaCentavos = precioElegido({
				precioFijoCentavos: mercancia.precioFijoCentavos,
				costoCc,
				recargoPorciento: recargo,
				moneda: ajustes.moneda
			});
			return {
				id: mercancia.id,
				nombre: mercancia.nombre,
				recargoPorciento: mercancia.recargoPorciento,
				cantidad: compra.cantidad,
				precioUnitarioCentavos: compra.precioUnitarioCentavos,
				gastosCentavos: gastosDeLaCompra.reduce((total, gasto) => total + gasto.montoCentavos, 0),
				costoUnitarioCc: costoCc,
				precioVentaCentavos,
				gananciaCc: gananciaPorPieza(precioVentaCentavos!, costoCc)
			};
		});
}

export interface CompraDeMercancia {
	id: string;
	fecha: number;
	cantidad: number;
	precioUnitarioCentavos: number;
	gastos: GastoDeCompra[];
	gastosCentavos: number;
	costoUnitarioCc: number;
}

export async function obtenerMercancia(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<Mercancia | undefined> {
	return base.mercancias.get(id);
}

export async function actualizarMercancia(
	base: BaseDeDatos = basePredeterminada,
	id: string,
	datos: { nombre: string }
): Promise<void> {
	const mercancia = await base.mercancias.get(id);
	if (!mercancia) throw new Error(`No existe la mercancía ${id}`);
	await base.transaction('rw', base.mercancias, async () => {
		if (datos.nombre !== mercancia.nombre) await verificarNombre(base.mercancias, datos.nombre, id);
		await base.mercancias.put({ ...mercancia, nombre: datos.nombre });
	});
}

export async function listarComprasDeMercancia(
	base: BaseDeDatos = basePredeterminada,
	mercanciaId: string
): Promise<CompraDeMercancia[]> {
	const compras = await base.compras.where('mercanciaId').equals(mercanciaId).toArray();
	const gastos = await base.gastosDeCompra.toArray();
	const gastosPorCompra = new Map<string, GastoDeCompra[]>();
	for (const gasto of gastos) {
		const lista = gastosPorCompra.get(gasto.compraId) ?? [];
		lista.push({ concepto: gasto.concepto, montoCentavos: gasto.montoCentavos });
		gastosPorCompra.set(gasto.compraId, lista);
	}
	return compras
		.sort((a, b) => b.fecha - a.fecha)
		.map((compra) => {
			const gastosDeLaCompra = gastosPorCompra.get(compra.id) ?? [];
			return {
				id: compra.id,
				fecha: compra.fecha,
				cantidad: compra.cantidad,
				precioUnitarioCentavos: compra.precioUnitarioCentavos,
				gastos: gastosDeLaCompra,
				gastosCentavos: gastosDeLaCompra.reduce((total, gasto) => total + gasto.montoCentavos, 0),
				costoUnitarioCc: costoUnitarioDeCompra(
					compra.precioUnitarioCentavos,
					compra.cantidad,
					gastosDeLaCompra
				)
			};
		});
}

export async function eliminarCompra(
	base: BaseDeDatos = basePredeterminada,
	compraId: string
): Promise<void> {
	await base.transaction('rw', base.compras, base.gastosDeCompra, async () => {
		await base.gastosDeCompra.where('compraId').equals(compraId).delete();
		await base.compras.delete(compraId);
	});
}

export async function eliminarMercancia(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<void> {
	await base.transaction('rw', base.mercancias, base.compras, base.gastosDeCompra, async () => {
		const compras = await base.compras.where('mercanciaId').equals(id).toArray();
		for (const compra of compras) {
			await base.gastosDeCompra.where('compraId').equals(compra.id).delete();
		}
		await base.compras.where('mercanciaId').equals(id).delete();
		await base.mercancias.delete(id);
	});
}
