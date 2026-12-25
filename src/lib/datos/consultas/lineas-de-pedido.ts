import { nombreDeLinea } from '$lib/dominio/presentaciones';
import type { PresentacionDeLinea } from '$lib/dominio/tipos';
import { db as basePredeterminada, type BaseDeDatos, type LineaDePedido } from '../db';
import { idNuevo, porTurno, turnoNuevo } from './comun';
import { listarMercanciasConCosto } from './mercancias';
import { crearPedido } from './pedidos';
import { costoDeReceta } from './recetas';

export const TABLAS_DE_LINEAS = [
	'clientes',
	'pedidos',
	'lineasDePedido',
	'recetas',
	'lineasDeReceta',
	'ingredientes',
	'gastosDeReceta',
	'decoraciones',
	'decoracionesDeReceta',
	'ajustes',
	'mercancias',
	'compras',
	'gastosDeCompra'
] as const;

export class FaltaPrecio extends Error {
	constructor() {
		super('Falta el precio del producto');
		this.name = 'FaltaPrecio';
	}
}

export type DatosDeLineaDePedido = {
	tipo: 'receta' | 'mercancia';
	refId: string;
	cantidad: number;
	precioUnitarioCentavos?: number;
	presentacion?: PresentacionDeLinea;
};

type ProductoDisponible = {
	nombre: string;
	sugerido: number | null;
	costoUnitarioCc: number | null;
};

async function precioSugeridoDe(
	base: BaseDeDatos,
	tipo: 'receta' | 'mercancia',
	refId: string,
	presentacionId?: string
): Promise<ProductoDisponible | null> {
	if (tipo === 'receta') {
		const receta = await base.recetas.get(refId);
		if (!receta) return null;
		const presentacion = presentacionId
			? receta.presentaciones?.find((item) => item.id === presentacionId)
			: undefined;
		if (presentacionId && !presentacion)
			throw new Error(`No existe la presentación ${presentacionId}`);
		const resumen = await costoDeReceta(base, refId);
		return {
			nombre: receta.nombre,
			sugerido: presentacion ? presentacion.precioCentavos : resumen.precioPiezaCentavos,
			costoUnitarioCc:
				resumen.costoPiezaConocidoCc !== null
					? resumen.costoPiezaConocidoCc * (presentacion?.piezas ?? 1)
					: null
		};
	}
	const mercancia = await base.mercancias.get(refId);
	if (!mercancia) return null;
	const item = (await listarMercanciasConCosto(base)).find((cada) => cada.id === refId);
	return {
		nombre: mercancia.nombre,
		sugerido: item?.precioVentaCentavos ?? null,
		costoUnitarioCc: item?.costoUnitarioCc ?? null
	};
}

export async function agregarLineaDePedido(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string,
	datos: DatosDeLineaDePedido
): Promise<{ id: string; sumada: boolean }> {
	if (!Number.isInteger(datos.cantidad) || datos.cantidad <= 0) {
		throw new Error('La cantidad debe ser un entero mayor que cero');
	}
	if (
		datos.precioUnitarioCentavos !== undefined &&
		(!Number.isInteger(datos.precioUnitarioCentavos) || datos.precioUnitarioCentavos < 0)
	) {
		throw new Error('El precio debe ser un entero mayor o igual a cero');
	}
	return base.transaction(
		'rw',
		TABLAS_DE_LINEAS.map((tabla) => base[tabla]),
		async () => {
			const pedido = await base.pedidos.get(pedidoId);
			if (!pedido) throw new Error(`No existe el pedido ${pedidoId}`);
			const producto = await precioSugeridoDe(
				base,
				datos.tipo,
				datos.refId,
				datos.presentacion?.id
			);
			if (!producto) {
				throw new Error(
					datos.tipo === 'receta'
						? `No existe la receta ${datos.refId}`
						: `No existe la mercancía ${datos.refId}`
				);
			}
			const existentes = await base.lineasDePedido.where('pedidoId').equals(pedidoId).toArray();
			const igual = existentes.find(
				(linea) =>
					linea.tipo === datos.tipo &&
					linea.refId === datos.refId &&
					(linea.presentacion?.id ?? null) === (datos.presentacion?.id ?? null) &&
					(datos.precioUnitarioCentavos === undefined ||
						linea.precioUnitarioCentavos === datos.precioUnitarioCentavos)
			);
			if (igual) {
				await base.lineasDePedido.put({ ...igual, cantidad: igual.cantidad + datos.cantidad });
				return { id: igual.id, sumada: true };
			}
			const precio = datos.precioUnitarioCentavos ?? producto.sugerido;
			if (precio === null) throw new FaltaPrecio();
			const id = idNuevo();
			await base.lineasDePedido.add({
				id,
				pedidoId,
				tipo: datos.tipo,
				refId: datos.refId,
				nombre: producto.nombre,
				cantidad: datos.cantidad,
				precioUnitarioCentavos: precio,
				costoUnitarioCc: producto.costoUnitarioCc,
				...(datos.presentacion ? { presentacion: datos.presentacion } : {}),
				creadoEn: turnoNuevo(existentes, Date.now())
			});
			return { id, sumada: false };
		}
	);
}

export async function listarLineasDePedido(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string
): Promise<LineaDePedido[]> {
	const lineas = await base.lineasDePedido.where('pedidoId').equals(pedidoId).toArray();
	return lineas.sort(porTurno);
}

export type DestinoDeCopiaDePedido = {
	fechaEntrega: string;
	horaEntrega: string;
	repiteCada?: 1 | 2;
};

export async function copiarPedido(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string,
	ahora = Date.now(),
	destino: DestinoDeCopiaDePedido = { fechaEntrega: '', horaEntrega: '' }
): Promise<{ id: string; omitidas: string[] }> {
	return base.transaction(
		'rw',
		TABLAS_DE_LINEAS.map((tabla) => base[tabla]),
		async () => {
			const pedido = await base.pedidos.get(pedidoId);
			if (!pedido) throw new Error(`No existe el pedido ${pedidoId}`);
			const clienteId =
				pedido.clienteId !== null && (await base.clientes.get(pedido.clienteId))
					? pedido.clienteId
					: null;
			const id = await crearPedido(base, {
				clienteId,
				fechaEntrega: destino.fechaEntrega,
				horaEntrega: destino.horaEntrega,
				lugarEntrega: pedido.lugarEntrega,
				envioCentavos: pedido.envioCentavos,
				adelantoCentavos: 0,
				notas: pedido.notas,
				creadoEn: ahora,
				...(destino.repiteCada === undefined ? {} : { repiteCada: destino.repiteCada })
			});
			const omitidas: string[] = [];
			for (const linea of await listarLineasDePedido(base, pedidoId)) {
				const receta = linea.tipo === 'receta' ? await base.recetas.get(linea.refId) : undefined;
				const actual = linea.presentacion
					? receta?.presentaciones?.find((item) => item.id === linea.presentacion!.id)
					: undefined;
				if (linea.presentacion && !actual) {
					omitidas.push(nombreDeLinea(linea));
					continue;
				}
				const producto = await precioSugeridoDe(base, linea.tipo, linea.refId, actual?.id);
				if (!producto) {
					omitidas.push(nombreDeLinea(linea));
					continue;
				}
				await agregarLineaDePedido(base, id, {
					tipo: linea.tipo,
					refId: linea.refId,
					cantidad: linea.cantidad,
					...(actual
						? {
								presentacion: {
									id: actual.id,
									nombre: actual.nombre,
									piezas: actual.piezas
								}
							}
						: {}),
					...(producto.sugerido === null
						? { precioUnitarioCentavos: linea.precioUnitarioCentavos }
						: {})
				});
			}
			return { id, omitidas };
		}
	);
}

export async function repetirPedido(
	base: BaseDeDatos = basePredeterminada,
	pedidoId: string,
	ahora = Date.now()
): Promise<{ id: string; omitidas: string[] }> {
	return copiarPedido(base, pedidoId, ahora);
}

export async function cambiarLineaDePedido(
	base: BaseDeDatos = basePredeterminada,
	lineaId: string,
	datos: { cantidad: number; precioUnitarioCentavos: number }
): Promise<void> {
	const linea = await base.lineasDePedido.get(lineaId);
	if (!linea) throw new Error(`No existe la línea ${lineaId}`);
	if (!Number.isInteger(datos.cantidad) || datos.cantidad <= 0) {
		throw new Error('La cantidad debe ser un entero mayor que cero');
	}
	if (!Number.isInteger(datos.precioUnitarioCentavos) || datos.precioUnitarioCentavos < 0) {
		throw new Error('El precio debe ser un entero mayor o igual a cero');
	}
	await base.lineasDePedido.put({ ...linea, ...datos });
}

export async function eliminarLineaDePedido(
	base: BaseDeDatos = basePredeterminada,
	lineaId: string
): Promise<void> {
	await base.lineasDePedido.delete(lineaId);
}
