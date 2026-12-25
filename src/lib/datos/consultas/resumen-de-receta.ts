import {
	costoConGastos,
	costoDeDecoracionesPorPieza,
	costoDeTanda,
	gananciaPorPieza,
	precioDeDocena,
	precioElegido,
	trabajoDeTandaCc
} from '$lib/dominio/costos';
import { comoIngrediente } from '$lib/dominio/recetas-dentro';
import type {
	CadaDeGasto,
	Ingrediente,
	LineaDeReceta,
	Medidas,
	Moneda,
	Receta,
	Trabajo
} from '$lib/dominio/tipos';
import {
	db as basePredeterminada,
	type DecoracionGuardada,
	type BaseDeDatos,
	type RecetaGuardada
} from '../db';
import { obtenerAjustes } from './ajustes';
import { lineasPorReceta as agruparLineasPorReceta } from './recetas-dentro';

export interface ResumenDeReceta {
	ingredientesCc: number;
	gastosCc: number;
	trabajoCc: number;
	totalCc: number;
	decoracionesCc: number;
	porPiezaCc: number | null;
	costoPiezaConocidoCc: number | null;
	precioPiezaCentavos: number | null;
	gananciaPiezaCc: number | null;
	precioDocenaCentavos: number | null;
	faltaTrabajoEnAjustes: boolean;
	faltantes: string[];
}

export type GastosDeTanda = { concepto: string; montoCentavos: number; cada: CadaDeGasto }[];

export type DatosParaResumen = {
	receta: RecetaGuardada;
	lineas: LineaDeReceta[];
	ingredientes: Map<string, Ingrediente>;
	gastos: GastosDeTanda;
	decoraciones: DecoracionGuardada[];
	ajustes: { recargoPorciento: number; moneda: Moneda; trabajo?: Trabajo; medidas?: Medidas };
	recetas?: Map<string, Receta>;
	lineasPorReceta?: Map<string, LineaDeReceta[]>;
	gastosPorReceta?: Map<string, GastosDeTanda>;
	decoracionesPorReceta?: Map<string, DecoracionGuardada[]>;
	costosDeTanda?: Map<string, number | null>;
};

type ContextoDentro = {
	recetas: Map<string, Receta>;
	lineasPorReceta: Map<string, LineaDeReceta[]>;
	gastosPorReceta: Map<string, GastosDeTanda>;
	decoracionesPorReceta: Map<string, DecoracionGuardada[]>;
	ingredientes: Map<string, Ingrediente>;
	ajustes: DatosParaResumen['ajustes'];
	costosDeTanda: Map<string, number | null>;
	enCurso: Set<string>;
};

function ingredientesDeDentro(
	lineas: LineaDeReceta[],
	contexto: ContextoDentro
): Map<string, Ingrediente> {
	const ingredientes = new Map(contexto.ingredientes);
	for (const linea of lineas) {
		if (!linea.esReceta) continue;
		const interior = contexto.recetas.get(linea.ingredienteId);
		if (!interior?.rinde) continue;
		const costo = costoTandaDeReceta(linea.ingredienteId, contexto);
		if (costo !== null) ingredientes.set(linea.ingredienteId, comoIngrediente(interior, costo));
	}
	return ingredientes;
}

function costoTandaDeReceta(recetaId: string, contexto: ContextoDentro): number | null {
	if (contexto.costosDeTanda.has(recetaId)) return contexto.costosDeTanda.get(recetaId)!;
	if (contexto.enCurso.has(recetaId)) return null;
	const receta = contexto.recetas.get(recetaId);
	if (!receta) return null;
	contexto.enCurso.add(recetaId);
	const lineas = contexto.lineasPorReceta.get(recetaId) ?? [];
	const tanda =
		lineas.length === 0
			? { totalCc: 0, faltantes: [recetaId] }
			: costoDeTanda(lineas, ingredientesDeDentro(lineas, contexto), contexto.ajustes.medidas);
	contexto.enCurso.delete(recetaId);
	if (tanda.faltantes.length > 0) {
		contexto.costosDeTanda.set(recetaId, null);
		return null;
	}
	const trabajoCc = trabajoDeTandaCc(contexto.ajustes.trabajo, receta.minutosDeTrabajo);
	const decoracionesCc =
		costoDeDecoracionesPorPieza(contexto.decoracionesPorReceta.get(recetaId) ?? []) * receta.piezas;
	const totalCc =
		costoConGastos(
			tanda.totalCc,
			contexto.gastosPorReceta.get(recetaId) ?? [],
			receta.piezas,
			trabajoCc
		).totalCc + decoracionesCc;
	contexto.costosDeTanda.set(recetaId, totalCc);
	return totalCc;
}

export function calcularResumenDeReceta({
	receta,
	lineas,
	ingredientes,
	gastos,
	decoraciones,
	ajustes,
	recetas,
	lineasPorReceta,
	gastosPorReceta,
	decoracionesPorReceta,
	costosDeTanda
}: DatosParaResumen): ResumenDeReceta {
	const contexto: ContextoDentro | undefined =
		recetas && lineasPorReceta
			? {
					recetas,
					lineasPorReceta,
					gastosPorReceta: gastosPorReceta ?? new Map(),
					decoracionesPorReceta: decoracionesPorReceta ?? new Map(),
					ingredientes,
					ajustes,
					costosDeTanda: costosDeTanda ?? new Map(),
					enCurso: new Set()
				}
			: undefined;
	const conDentro = contexto ? ingredientesDeDentro(lineas, contexto) : ingredientes;
	const tanda = costoDeTanda(lineas, conDentro, ajustes.medidas);
	const ingredientesCc = tanda.totalCc;
	const trabajoCc = trabajoDeTandaCc(ajustes.trabajo, receta.minutosDeTrabajo);
	const calculado = costoConGastos(ingredientesCc, gastos, receta.piezas, trabajoCc);
	const { totalCc, gastosCc, porPiezaCc: porPieza } = calculado;
	const faltaTrabajoEnAjustes = Boolean(receta.minutosDeTrabajo) && !ajustes.trabajo;
	const decoracionesPorPiezaCc = costoDeDecoracionesPorPieza(decoraciones);
	if (porPieza === null) {
		return {
			ingredientesCc,
			gastosCc,
			trabajoCc,
			totalCc,
			decoracionesCc: 0,
			porPiezaCc: null,
			costoPiezaConocidoCc: null,
			precioPiezaCentavos: null,
			gananciaPiezaCc: null,
			precioDocenaCentavos: null,
			faltaTrabajoEnAjustes,
			faltantes: tanda.faltantes
		};
	}

	const decoracionesCc = decoracionesPorPiezaCc * receta.piezas;
	const porPiezaConDecoraciones = porPieza + decoracionesPorPiezaCc;
	const costoConocido =
		lineas.length > 0 && tanda.faltantes.length === 0 ? porPiezaConDecoraciones : null;
	const recargo = receta.recargoPorciento ?? ajustes.recargoPorciento;
	const precioPieza = precioElegido({
		precioFijoCentavos: receta.precioFijoCentavos,
		costoCc: costoConocido,
		recargoPorciento: recargo,
		moneda: ajustes.moneda
	});
	return {
		ingredientesCc,
		gastosCc,
		trabajoCc,
		totalCc: totalCc + decoracionesCc,
		decoracionesCc,
		porPiezaCc: porPiezaConDecoraciones,
		costoPiezaConocidoCc: costoConocido,
		precioPiezaCentavos: precioPieza,
		gananciaPiezaCc:
			precioPieza !== null && costoConocido !== null
				? gananciaPorPieza(precioPieza, costoConocido)
				: null,
		precioDocenaCentavos: precioPieza !== null ? precioDeDocena(precioPieza) : null,
		faltaTrabajoEnAjustes,
		faltantes: tanda.faltantes
	};
}

export async function cargarDatosDeRecetas(base: BaseDeDatos) {
	const [
		recetasGuardadas,
		lineasGuardadas,
		ingredientesGuardados,
		gastosGuardados,
		marcas,
		decoracionesGuardadas,
		ajustes
	] = await Promise.all([
		base.recetas.toArray(),
		base.lineasDeReceta.toArray(),
		base.ingredientes.toArray(),
		base.gastosDeReceta.toArray(),
		base.decoracionesDeReceta.toArray(),
		base.decoraciones.toArray(),
		obtenerAjustes(base)
	]);

	const recetas = new Map<string, RecetaGuardada>(
		recetasGuardadas.map((receta) => [
			receta.id,
			{ ...receta, preparacion: receta.preparacion ?? '' }
		])
	);
	const ingredientes = new Map<string, Ingrediente>(
		ingredientesGuardados.map((ingrediente) => [ingrediente.id, ingrediente])
	);
	const decoraciones = new Map<string, DecoracionGuardada>(
		decoracionesGuardadas.map((decoracion) => [decoracion.id, decoracion])
	);
	const lineasPorReceta = agruparLineasPorReceta(lineasGuardadas);
	const gastosPorReceta = new Map<string, GastosDeTanda>();
	for (const { recetaId, concepto, montoCentavos, cada } of gastosGuardados) {
		const lista = gastosPorReceta.get(recetaId) ?? [];
		lista.push({ concepto, montoCentavos, cada: cada ?? 'tanda' });
		gastosPorReceta.set(recetaId, lista);
	}
	const decoracionesPorReceta = new Map<string, DecoracionGuardada[]>();
	for (const marca of marcas) {
		const decoracion = decoraciones.get(marca.decoracionId);
		if (!decoracion) continue;
		const lista = decoracionesPorReceta.get(marca.recetaId) ?? [];
		lista.push(decoracion);
		decoracionesPorReceta.set(marca.recetaId, lista);
	}
	const ajustesParaResumen = {
		recargoPorciento: ajustes.recargoPorciento,
		moneda: ajustes.moneda,
		trabajo: ajustes.trabajo,
		medidas: ajustes.medidas
	};
	return {
		recetas,
		ingredientes,
		lineasPorReceta,
		gastosPorReceta,
		decoracionesPorReceta,
		ajustes: ajustesParaResumen
	};
}

export async function costoDeReceta(
	base: BaseDeDatos = basePredeterminada,
	recetaId: string
): Promise<ResumenDeReceta> {
	const datos = await cargarDatosDeRecetas(base);
	const receta = datos.recetas.get(recetaId);
	if (!receta) throw new Error(`No existe la receta ${recetaId}`);
	return calcularResumenDeReceta({
		receta,
		lineas: datos.lineasPorReceta.get(recetaId) ?? [],
		ingredientes: datos.ingredientes,
		gastos: datos.gastosPorReceta.get(recetaId) ?? [],
		decoraciones: datos.decoracionesPorReceta.get(recetaId) ?? [],
		ajustes: datos.ajustes,
		recetas: datos.recetas,
		lineasPorReceta: datos.lineasPorReceta,
		gastosPorReceta: datos.gastosPorReceta,
		decoracionesPorReceta: datos.decoracionesPorReceta,
		costosDeTanda: new Map()
	});
}
