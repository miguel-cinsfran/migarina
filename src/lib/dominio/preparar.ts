import { tandasParaPiezas } from './mercado';
import { piezasDeLinea } from './presentaciones';
import type { PresentacionDeLinea, Receta } from './tipos';

export type RecetaParaPreparar = Pick<Receta, 'id' | 'nombre' | 'piezas'>;

export interface LineaParaPreparar {
	tipo: 'receta' | 'mercancia';
	refId: string;
	nombre: string;
	cantidad: number;
	presentacion?: PresentacionDeLinea;
}

export interface PedidoParaPreparar {
	estado: 'pendiente' | 'entregado';
	fechaEntrega: string;
	lineas: LineaParaPreparar[];
}

export interface ProductoParaPreparar {
	tipo: 'receta' | 'mercancia';
	refId: string;
	nombre: string;
	cantidad: number;
	piezasPorTanda?: number;
	tandas?: number;
}

export interface GrupoDePreparar {
	dia: string;
	productos: ProductoParaPreparar[];
}

function isoLocal(ms: number): string {
	const fecha = new Date(ms);
	return `${String(fecha.getFullYear()).padStart(4, '0')}-${String(fecha.getMonth() + 1).padStart(
		2,
		'0'
	)}-${String(fecha.getDate()).padStart(2, '0')}`;
}

export function loQueHayQuePreparar(
	pedidos: PedidoParaPreparar[],
	recetas: RecetaParaPreparar[],
	hoy: number
): GrupoDePreparar[] {
	const hoyISO = isoLocal(hoy);
	const recetasPorId = new Map(recetas.map((receta) => [receta.id, receta]));
	const porDia = new Map<string, Map<string, ProductoParaPreparar>>();

	for (const pedido of pedidos) {
		if (pedido.estado !== 'pendiente') continue;
		const dia =
			pedido.fechaEntrega !== '' && pedido.fechaEntrega < hoyISO ? 'atrasado' : pedido.fechaEntrega;
		for (const linea of pedido.lineas) {
			const piezas = piezasDeLinea(linea);
			if (piezas <= 0) continue;
			const receta = linea.tipo === 'receta' ? recetasPorId.get(linea.refId) : undefined;
			const tipo = receta ? 'receta' : 'mercancia';
			const clave = `${tipo}:${linea.refId}`;
			const productos = porDia.get(dia) ?? new Map<string, ProductoParaPreparar>();
			porDia.set(dia, productos);
			const actual = productos.get(clave);
			if (actual) actual.cantidad += piezas;
			else
				productos.set(clave, {
					tipo,
					refId: linea.refId,
					nombre: receta?.nombre ?? linea.nombre,
					cantidad: piezas
				});
		}
	}

	return [...porDia.entries()]
		.sort(([a], [b]) => {
			if (a === 'atrasado') return -1;
			if (b === 'atrasado') return 1;
			if (a === '') return 1;
			if (b === '') return -1;
			return a.localeCompare(b);
		})
		.map(([dia, productos]) => ({
			dia,
			productos: [...productos.values()]
				.sort(
					(a, b) =>
						(a.tipo === 'receta' ? 0 : 1) - (b.tipo === 'receta' ? 0 : 1) ||
						a.nombre.localeCompare(b.nombre)
				)
				.map((producto) => {
					const receta = producto.tipo === 'receta' ? recetasPorId.get(producto.refId) : undefined;
					return receta
						? {
								...producto,
								piezasPorTanda: receta.piezas,
								tandas: tandasParaPiezas(producto.cantidad, receta.piezas)
							}
						: producto;
				})
		}));
}
