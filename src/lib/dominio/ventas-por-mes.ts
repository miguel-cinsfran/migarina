import { aCc } from './dinero';
import { piezasDeLinea } from './presentaciones';
import type { PresentacionDeLinea } from './tipos';
import {
	rangoDeMes,
	resumenDeVentas,
	type LineaParaPedido,
	type PedidoParaResumen,
	type RangoDeVentas,
	type ResumenDeVentas
} from './pedidos';

export type LineaVendida = LineaParaPedido & {
	tipo: 'receta' | 'mercancia';
	refId: string;
	nombre: string;
	presentacion?: PresentacionDeLinea;
};

export type PedidoVendido = Omit<PedidoParaResumen, 'lineas'> & { lineas: LineaVendida[] };

export type VentasDelMes = ResumenDeVentas & { mes: string };

export type ProductoDelMes = {
	clave: string;
	nombre: string;
	cantidad: number;
	vendidoCentavos: number;
	gananciaCc: number;
	sinCosto: boolean;
};

type ProductoAcumulado = Omit<ProductoDelMes, 'sinCosto'> & { conCosto: boolean };

const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/;

export function claveDeMes(fecha: Date): string {
	return `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
}

export function rangoDeClaveDeMes(mes: string): RangoDeVentas | null {
	if (!MES_VALIDO.test(mes)) return null;
	const [anio, numeroMes] = mes.split('-').map(Number);
	return rangoDeMes(new Date(anio, numeroMes - 1, 1));
}

export function ventasPorMes(pedidos: PedidoParaResumen[]): VentasDelMes[] {
	const rangos = new Map<string, RangoDeVentas>();
	for (const pedido of pedidos) {
		if (pedido.estado !== 'entregado' || pedido.entregadoEn === null) continue;
		const fecha = new Date(pedido.entregadoEn);
		const mes = claveDeMes(fecha);
		if (!rangos.has(mes)) rangos.set(mes, rangoDeMes(fecha));
	}
	return [...rangos.entries()]
		.map(([mes, rango]) => ({ mes, ...resumenDeVentas(pedidos, rango) }))
		.sort((a, b) => (a.mes < b.mes ? 1 : a.mes > b.mes ? -1 : 0));
}

export function productosDelMes(pedidos: PedidoVendido[], mes: string): ProductoDelMes[] {
	const rango = rangoDeClaveDeMes(mes);
	if (!rango) return [];
	const entregados = pedidos
		.filter(
			(pedido) =>
				pedido.estado === 'entregado' &&
				pedido.entregadoEn !== null &&
				pedido.entregadoEn >= rango.desde &&
				pedido.entregadoEn <= rango.hasta
		)
		.sort((a, b) => (b.entregadoEn ?? 0) - (a.entregadoEn ?? 0));
	const porProducto = new Map<string, ProductoAcumulado>();
	for (const pedido of entregados) {
		for (const linea of pedido.lineas) {
			const clave = `${linea.tipo}:${linea.refId}`;
			const vendido = linea.precioUnitarioCentavos * linea.cantidad;
			const ganancia =
				linea.costoUnitarioCc === null ? 0 : aCc(vendido) - linea.costoUnitarioCc * linea.cantidad;
			const piezas = piezasDeLinea(linea);
			const actual = porProducto.get(clave);
			if (actual) {
				actual.cantidad += piezas;
				actual.vendidoCentavos += vendido;
				actual.gananciaCc += ganancia;
				actual.conCosto ||= linea.costoUnitarioCc !== null;
			} else {
				porProducto.set(clave, {
					clave,
					nombre: linea.nombre,
					cantidad: piezas,
					vendidoCentavos: vendido,
					gananciaCc: ganancia,
					conCosto: linea.costoUnitarioCc !== null
				});
			}
		}
	}
	return [...porProducto.values()]
		.map(({ conCosto, ...producto }) => ({ ...producto, sinCosto: !conCosto }))
		.sort(
			(a, b) =>
				Number(a.sinCosto) - Number(b.sinCosto) ||
				b.gananciaCc - a.gananciaCc ||
				b.vendidoCentavos - a.vendidoCentavos ||
				(a.nombre < b.nombre ? -1 : a.nombre > b.nombre ? 1 : 0)
		);
}
