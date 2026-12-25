import { aCc, aCentavos, redondearArribaAMultiplo } from './dinero';
import { MEDIDAS_DE_FABRICA, cantidadEnBase } from './medidas';
import type {
	CadaDeGasto,
	GastoDeCompra,
	Ingrediente,
	LineaDeReceta,
	Medidas,
	Moneda,
	Trabajo
} from './tipos';

export function costoDeLinea(
	ing: Ingrediente,
	linea: LineaDeReceta,
	medidas: Medidas = MEDIDAS_DE_FABRICA
): number {
	const cantidadUsada = cantidadEnBase(linea.cantidad, linea.unidad, ing, medidas);
	if (cantidadUsada === null) {
		throw new Error(`La unidad no corresponde al ingrediente ${ing.nombre}`);
	}
	if (ing.cantidadBase <= 0) {
		throw new Error(`La cantidad base del ingrediente ${ing.nombre} debe ser positiva`);
	}
	const costoPorBase = ing.costoCc ?? aCc(ing.precioCentavos);
	return Math.round((costoPorBase * cantidadUsada) / ing.cantidadBase);
}

export function costoDeTanda(
	lineas: LineaDeReceta[],
	ingredientes: Map<string, Ingrediente>,
	medidas: Medidas = MEDIDAS_DE_FABRICA
): { totalCc: number; faltantes: string[] } {
	let totalCc = 0;
	const faltantes: string[] = [];
	for (const linea of lineas) {
		const ingrediente = ingredientes.get(linea.ingredienteId);
		if (!ingrediente) {
			faltantes.push(linea.ingredienteId);
			continue;
		}
		if (cantidadEnBase(linea.cantidad, linea.unidad, ingrediente, medidas) === null) {
			faltantes.push(linea.ingredienteId);
			continue;
		}
		totalCc += costoDeLinea(ingrediente, linea, medidas);
	}
	return { totalCc, faltantes };
}

export function costoDeDecoracionesPorPieza(decoraciones: { precioCentavos: number }[]): number {
	return decoraciones.reduce((total, decoracion) => total + aCc(decoracion.precioCentavos), 0);
}

export interface GastoDeTanda {
	montoCentavos: number;
	cada?: CadaDeGasto;
}

export function costoConGastos(
	ingredientesCc: number,
	gastos: GastoDeTanda[],
	piezas: number,
	trabajoCc = 0
): { totalCc: number; gastosCc: number; porPiezaCc: number | null } {
	let porTandaCc = 0;
	let unitarioCc = 0;
	for (const gasto of gastos) {
		if (gasto.cada === 'pieza') unitarioCc += aCc(gasto.montoCentavos);
		else porTandaCc += aCc(gasto.montoCentavos);
	}
	if (piezas <= 0) {
		return {
			totalCc: ingredientesCc + porTandaCc + trabajoCc,
			gastosCc: porTandaCc,
			porPiezaCc: null
		};
	}
	const porPiezaCc = Math.round((ingredientesCc + porTandaCc + trabajoCc) / piezas) + unitarioCc;
	const gastosCc = porTandaCc + unitarioCc * piezas;
	return { totalCc: ingredientesCc + gastosCc + trabajoCc, gastosCc, porPiezaCc };
}

export function costoDeHoraCc(trabajo: Trabajo): number | null {
	const porHoraCc = aCc(trabajo.porHoraCentavos);
	if (trabajo.gastosDelMesCentavos === 0) return porHoraCc;
	if (trabajo.horasDelMes <= 0) return null;
	return porHoraCc + aCc(trabajo.gastosDelMesCentavos) / trabajo.horasDelMes;
}

export function trabajoDeTandaCc(
	trabajo: Trabajo | undefined,
	minutos: number | undefined
): number {
	if (!trabajo || !minutos || minutos <= 0) return 0;
	const porHoraCc = costoDeHoraCc(trabajo);
	if (porHoraCc === null) return 0;
	return Math.round((porHoraCc * minutos) / 60);
}

export function costoPorPieza(totalCc: number, piezas: number): number | null {
	if (piezas <= 0) return null;
	return Math.round(totalCc / piezas);
}

export function precioDeVenta(costoCc: number, recargoPorciento: number, moneda: Moneda): number {
	const costoConRecargoCc = (costoCc * (100 + recargoPorciento)) / 100;
	const centavos = aCentavos(costoConRecargoCc);
	return redondearArribaAMultiplo(centavos, moneda.multiploRedondeoCentavos);
}

export function precioElegido({
	precioFijoCentavos,
	costoCc,
	recargoPorciento,
	moneda
}: {
	precioFijoCentavos?: number | null;
	costoCc: number | null;
	recargoPorciento: number;
	moneda: Moneda;
}): number | null {
	if (precioFijoCentavos != null) return precioFijoCentavos;
	if (costoCc === null) return null;
	return precioDeVenta(costoCc, recargoPorciento, moneda);
}

export function gananciaPorPieza(precioCentavos: number, costoCc: number): number {
	return aCc(precioCentavos) - costoCc;
}

export function parteDeGanancia(precioCentavos: number, costoCc: number): number {
	if (precioCentavos === 0) return 0;
	return Math.round(((aCc(precioCentavos) - costoCc) / aCc(precioCentavos)) * 100);
}

export function precioDeDocena(precioPiezaCentavos: number): number {
	return precioPiezaCentavos * 12;
}

export function costoUnitarioDeCompra(
	precioUnitarioCentavos: number,
	cantidad: number,
	gastos: GastoDeCompra[]
): number {
	if (cantidad <= 0) throw new Error('La cantidad de la compra debe ser positiva');
	const totalCentavos =
		precioUnitarioCentavos * cantidad +
		gastos.reduce((total, gasto) => total + gasto.montoCentavos, 0);
	return Math.round(aCc(totalCentavos) / cantidad);
}

export function diferenciaDeCosto(antesCc: number, despuesCc: number): number {
	return despuesCc - antesCc;
}

export function cambioDePrecioPorciento(
	antes: { precioCentavos: number; cantidadBase: number },
	despues: { precioCentavos: number; cantidadBase: number }
): number {
	if (antes.cantidadBase <= 0 || despues.cantidadBase <= 0) {
		throw new Error('La cantidad base debe ser positiva para comparar precios');
	}
	const antesPorUnidad = antes.precioCentavos / antes.cantidadBase;
	const despuesPorUnidad = despues.precioCentavos / despues.cantidadBase;
	// Desde cero no se puede dividir: si sube se informa como 100.
	if (antesPorUnidad === 0) return despuesPorUnidad === 0 ? 0 : 100;
	return Math.round(((despuesPorUnidad - antesPorUnidad) / antesPorUnidad) * 100);
}
