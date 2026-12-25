import { z } from 'zod';
import { DIBUJOS, type Dibujo } from '$lib/dominio/dibujos';
import { convertirPedido } from '$lib/dominio/pedidos';
import type { FamiliaUnidad, Unidad } from '$lib/dominio/tipos';

export const VERSION_EXPORTE = 5;

const identificador = z.string().min(1);
const monto = z.number().int();
const cantidadPositiva = z.number().positive();
const familia: z.ZodType<FamiliaUnidad> = z.enum(['peso', 'volumen', 'conteo']);
const unidad: z.ZodType<Unidad> = z.enum([
	'g',
	'kg',
	'ml',
	'l',
	'u',
	'docena',
	'taza',
	'cucharada',
	'cucharadita'
]);

const ingrediente = z.object({
	id: identificador,
	nombre: z.string(),
	familia,
	cantidadBase: cantidadPositiva,
	precioCentavos: monto,
	gramosPorTaza: cantidadPositiva.optional(),
	creadoEn: z.number()
});

const cambioDePrecio = z.object({
	id: identificador,
	ingredienteId: identificador,
	precioCentavos: monto,
	cantidadBase: cantidadPositiva,
	fecha: z.number()
});

const trabajo = z.object({
	porHoraCentavos: monto,
	gastosDelMesCentavos: monto,
	horasDelMes: z.number().nonnegative()
});

const precioFijoCentavos = z.number().int().positive().optional();

const presentacion = z.object({
	id: identificador,
	nombre: z.string(),
	piezas: z.number().int().positive(),
	precioCentavos: z.number().int().positive()
});

const presentacionDeLinea = z.object({
	id: identificador,
	nombre: z.string(),
	piezas: z.number().int().positive()
});

const dibujo: z.ZodType<Dibujo> = z.enum(DIBUJOS);

const rinde = z.object({
	cantidad: cantidadPositiva,
	unidad: z.enum(['g', 'kg', 'ml', 'l', 'u'])
});

const receta = z
	.object({
		id: identificador,
		nombre: z.string(),
		piezas: cantidadPositiva,
		recargoPorciento: z.number().nonnegative().nullable(),
		precioFijoCentavos,
		presentaciones: z.array(presentacion).optional(),
		preparacion: z.string().optional().default(''),
		minutosDeTrabajo: z.number().int().positive().optional(),
		rinde: rinde.optional(),
		soloDentro: z.literal(true).optional(),
		dibujo: dibujo.optional(),
		creadoEn: z.number()
	})
	.refine((valor) => !valor.soloDentro || valor.rinde !== undefined);

const lineaDeReceta = z.object({
	id: identificador,
	recetaId: identificador,
	ingredienteId: identificador,
	cantidad: cantidadPositiva,
	unidad,
	esReceta: z.literal(true).optional(),
	creadoEn: z.number().optional()
});

const mercancia = z.object({
	id: identificador,
	nombre: z.string(),
	recargoPorciento: z.number().nonnegative().nullable(),
	precioFijoCentavos,
	creadoEn: z.number()
});

const compra = z.object({
	id: identificador,
	mercanciaId: identificador,
	cantidad: cantidadPositiva,
	precioUnitarioCentavos: monto,
	fecha: z.number()
});

const gastoDeCompra = z.object({
	id: identificador,
	compraId: identificador,
	concepto: z.string(),
	montoCentavos: monto
});

const gastoDeReceta = z.object({
	id: identificador,
	recetaId: identificador,
	concepto: z.string(),
	montoCentavos: monto,
	cada: z.enum(['tanda', 'pieza']).optional(),
	creadoEn: z.number()
});

const moneda = z.object({
	codigo: z.string().min(1),
	decimales: z.number().int().nonnegative(),
	multiploRedondeoCentavos: z.number().int().positive()
});

const horaDeAviso = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

const recordatorios = z.object({
	entregas: z.boolean(),
	cobros: z.boolean(),
	respaldo: z.boolean(),
	horaEntregas: horaDeAviso.optional(),
	diasEntregas: z.enum(['antes', 'mismo', 'ambos']).optional(),
	horaCobros: horaDeAviso.optional(),
	diaCobros: z.number().int().min(0).max(6).optional(),
	horaRespaldo: horaDeAviso.optional(),
	sonido: z.enum(['agudos', 'largo', 'cerca', 'telefono']).optional()
});

const negocio = z.object({
	nombre: z.string(),
	comoPagar: z.string(),
	pais: z.enum(['MX', 'PY']).nullable(),
	otrosPaises: z.boolean()
});

const medidas = z.object({
	tazaMl: cantidadPositiva,
	cucharadaMl: cantidadPositiva,
	cucharaditaMl: cantidadPositiva,
	uso: z.enum(['gramos', 'tazas', 'ambas'])
});

const ajustes = z.object({
	id: z.literal(1),
	moneda,
	recargoPorciento: z.number().nonnegative(),
	sonidos: z.boolean().optional().default(true),
	recordatorios: recordatorios.optional().default({
		entregas: false,
		cobros: false,
		respaldo: false
	}),
	trabajo: trabajo.optional(),
	negocio: negocio.optional(),
	medidas: medidas.optional()
});

const cliente = z.object({
	id: identificador,
	nombre: z.string(),
	telefono: z.string(),
	pais: z.enum(['MX', 'PY']).optional(),
	creadoEn: z.number()
});

const pago = z.object({
	id: identificador,
	montoCentavos: z.number().int().positive(),
	fecha: z.number()
});

const pedido = z.preprocess(
	(valor) => {
		if (
			typeof valor === 'object' &&
			valor !== null &&
			'adelantoCentavos' in valor &&
			!('pagos' in valor) &&
			typeof (valor as { creadoEn?: unknown }).creadoEn === 'number'
		) {
			return convertirPedido(valor as { id: string; creadoEn: number; adelantoCentavos: number });
		}
		return valor;
	},
	z
		.object({
			id: identificador,
			clienteId: identificador.nullable(),
			fechaEntrega: z.string(),
			horaEntrega: z
				.union([z.literal(''), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)])
				.optional()
				.default(''),
			lugarEntrega: z.string().optional().default(''),
			envioCentavos: z.number().int().nonnegative().optional().default(0),
			pagos: z.array(pago),
			notas: z.string(),
			estado: z.enum(['pendiente', 'entregado']),
			creadoEn: z.number(),
			entregadoEn: z.number().nullable(),
			repiteCada: z.union([z.literal(1), z.literal(2)]).optional(),
			siguienteId: identificador.optional()
		})
		.transform((pedido) => ({
			...pedido,
			horaEntrega: pedido.fechaEntrega === '' ? '' : pedido.horaEntrega,
			repiteCada: pedido.fechaEntrega === '' ? undefined : pedido.repiteCada
		}))
);

const lineaDePedido = z.object({
	id: identificador,
	pedidoId: identificador,
	tipo: z.enum(['receta', 'mercancia']),
	refId: identificador,
	nombre: z.string(),
	cantidad: cantidadPositiva,
	precioUnitarioCentavos: monto,
	costoUnitarioCc: z.number().nullable(),
	presentacion: presentacionDeLinea.optional(),
	creadoEn: z.number()
});

const decoracion = z.object({
	id: identificador,
	nombre: z.string(),
	precioCentavos: monto,
	creadoEn: z.number()
});

const decoracionDeReceta = z.object({
	id: identificador,
	recetaId: identificador,
	decoracionId: identificador
});

export const EsquemaExportacion = z.object({
	version: z.number().int(),
	fechaExportacion: z.number(),
	ingredientes: z.array(ingrediente),
	cambiosDePrecio: z.array(cambioDePrecio),
	recetas: z.array(receta),
	lineasDeReceta: z.array(lineaDeReceta),
	mercancias: z.array(mercancia),
	compras: z.array(compra),
	gastosDeCompra: z.array(gastoDeCompra),
	gastosDeReceta: z.array(gastoDeReceta).optional().default([]),
	ajustes: z.array(ajustes),
	clientes: z.array(cliente).optional().default([]),
	pedidos: z.array(pedido).optional().default([]),
	lineasDePedido: z.array(lineaDePedido).optional().default([]),
	decoraciones: z.array(decoracion).optional().default([]),
	decoracionesDeReceta: z.array(decoracionDeReceta).optional().default([])
});

export type Exportacion = z.infer<typeof EsquemaExportacion>;
