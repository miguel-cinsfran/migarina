import Dexie, { type Table } from 'dexie';
import type { RecordatoriosAjustes as Recordatorios } from '$lib/dominio/recordatorios';
import { convertirPedido, type Pago } from '$lib/dominio/pedidos';
import type {
	CadaDeGasto,
	Decoracion,
	GastoDeCompra,
	Ingrediente,
	LineaDeReceta,
	Medidas,
	Moneda,
	PresentacionDeLinea,
	Receta,
	Trabajo
} from '$lib/dominio/tipos';

export type CambioDePrecio = {
	id: string;
	ingredienteId: string;
	precioCentavos: number;
	cantidadBase: number;
	fecha: number;
};

export type Mercancia = {
	id: string;
	nombre: string;
	recargoPorciento: number | null;
	precioFijoCentavos?: number;
	creadoEn: number;
};

export type Compra = {
	id: string;
	mercanciaId: string;
	cantidad: number;
	precioUnitarioCentavos: number;
	fecha: number;
};

export type { Recordatorios };

export type Ajustes = {
	id: 1;
	moneda: Moneda;
	recargoPorciento: number;
	sonidos: boolean;
	recordatorios?: Recordatorios;
	trabajo?: Trabajo;
	negocio?: { nombre: string; comoPagar: string; pais: 'MX' | 'PY' | null; otrosPaises: boolean };
	medidas?: Medidas;
};

export type IngredienteGuardado = Ingrediente & { creadoEn: number };
export type LineaDeRecetaGuardada = LineaDeReceta & {
	id: string;
	recetaId: string;
	creadoEn?: number;
};
export type RecetaGuardada = Receta & { creadoEn: number };
export type GastoDeCompraGuardado = GastoDeCompra & { id: string; compraId: string };
export type GastoDeRecetaGuardado = GastoDeCompra & {
	id: string;
	recetaId: string;
	creadoEn: number;
	cada?: CadaDeGasto;
};
export type DecoracionGuardada = Decoracion & { creadoEn: number };
export type DecoracionDeRecetaGuardada = {
	id: string;
	recetaId: string;
	decoracionId: string;
};

export type Cliente = {
	id: string;
	nombre: string;
	telefono: string;
	pais?: 'MX' | 'PY';
	creadoEn: number;
};

export type Pedido = {
	id: string;
	clienteId: string | null;
	fechaEntrega: string;
	horaEntrega: string;
	lugarEntrega: string;
	envioCentavos: number;
	pagos: Pago[];
	notas: string;
	estado: 'pendiente' | 'entregado';
	creadoEn: number;
	entregadoEn: number | null;
	repiteCada?: 1 | 2;
	siguienteId?: string;
};

export type LineaDePedido = {
	id: string;
	pedidoId: string;
	tipo: 'receta' | 'mercancia';
	refId: string;
	nombre: string;
	cantidad: number;
	precioUnitarioCentavos: number;
	costoUnitarioCc: number | null;
	presentacion?: PresentacionDeLinea;
	creadoEn: number;
};

export class BaseDeDatos extends Dexie {
	ingredientes!: Table<IngredienteGuardado, string>;
	cambiosDePrecio!: Table<CambioDePrecio, string>;
	recetas!: Table<RecetaGuardada, string>;
	lineasDeReceta!: Table<LineaDeRecetaGuardada, string>;
	mercancias!: Table<Mercancia, string>;
	compras!: Table<Compra, string>;
	gastosDeCompra!: Table<GastoDeCompraGuardado, string>;
	gastosDeReceta!: Table<GastoDeRecetaGuardado, string>;
	ajustes!: Table<Ajustes, 1>;
	clientes!: Table<Cliente, string>;
	pedidos!: Table<Pedido, string>;
	lineasDePedido!: Table<LineaDePedido, string>;
	decoraciones!: Table<DecoracionGuardada, string>;
	decoracionesDeReceta!: Table<DecoracionDeRecetaGuardada, string>;

	constructor(nombre = 'migarina') {
		super(nombre);
		this.version(1).stores({
			ingredientes: 'id,nombre',
			cambiosDePrecio: 'id,ingredienteId',
			recetas: 'id',
			lineasDeReceta: 'id,recetaId,ingredienteId',
			mercancias: 'id',
			compras: 'id,mercanciaId',
			gastosDeCompra: 'id,compraId',
			ajustes: 'id'
		});
		this.version(2).stores({
			ingredientes: 'id,nombre',
			cambiosDePrecio: 'id,ingredienteId',
			recetas: 'id',
			lineasDeReceta: 'id,recetaId,ingredienteId',
			mercancias: 'id',
			compras: 'id,mercanciaId',
			gastosDeCompra: 'id,compraId',
			gastosDeReceta: 'id,recetaId',
			ajustes: 'id'
		});
		this.version(3).stores({
			ingredientes: 'id,nombre',
			cambiosDePrecio: 'id,ingredienteId',
			recetas: 'id',
			lineasDeReceta: 'id,recetaId,ingredienteId',
			mercancias: 'id',
			compras: 'id,mercanciaId',
			gastosDeCompra: 'id,compraId',
			gastosDeReceta: 'id,recetaId',
			ajustes: 'id',
			clientes: 'id,nombre',
			pedidos: 'id,clienteId,estado',
			lineasDePedido: 'id,pedidoId'
		});
		this.version(4).stores({
			ingredientes: 'id,nombre',
			cambiosDePrecio: 'id,ingredienteId',
			recetas: 'id',
			lineasDeReceta: 'id,recetaId,ingredienteId',
			mercancias: 'id',
			compras: 'id,mercanciaId',
			gastosDeCompra: 'id,compraId',
			gastosDeReceta: 'id,recetaId',
			ajustes: 'id',
			clientes: 'id,nombre',
			pedidos: 'id,clienteId,estado',
			lineasDePedido: 'id,pedidoId',
			decoraciones: 'id,nombre',
			decoracionesDeReceta: 'id,recetaId,decoracionId'
		});
		this.version(5)
			.stores({
				ingredientes: 'id,nombre',
				cambiosDePrecio: 'id,ingredienteId',
				recetas: 'id',
				lineasDeReceta: 'id,recetaId,ingredienteId',
				mercancias: 'id',
				compras: 'id,mercanciaId',
				gastosDeCompra: 'id,compraId',
				gastosDeReceta: 'id,recetaId',
				ajustes: 'id',
				clientes: 'id,nombre',
				pedidos: 'id,clienteId,estado',
				lineasDePedido: 'id,pedidoId',
				decoraciones: 'id,nombre',
				decoracionesDeReceta: 'id,recetaId,decoracionId'
			})
			.upgrade(async (transaccion) => {
				await transaccion
					.table('pedidos')
					.toCollection()
					.modify((pedido, contexto) => {
						contexto.value = {
							...convertirPedido(pedido),
							horaEntrega: '',
							lugarEntrega: '',
							envioCentavos: 0
						};
					});
			});
		this.on('populate', (transaccion) =>
			transaccion.table('ajustes').add({
				id: 1,
				moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
				recargoPorciento: 50,
				sonidos: true,
				recordatorios: { entregas: false, cobros: false, respaldo: false }
			})
		);
	}
}

export const db = new BaseDeDatos();
