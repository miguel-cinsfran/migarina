import type { Moneda } from './tipos';

export function aCc(centavos: number): number {
	return centavos * 100;
}

export function aCentavos(cc: number): number {
	return Math.round(cc / 100);
}

export function redondearArribaAMultiplo(centavos: number, multiplo: number): number {
	if (multiplo <= 1) return Math.ceil(centavos);
	return Math.ceil(centavos / multiplo) * multiplo;
}

const formateadores = new Map<string, Intl.NumberFormat>();

export function formatear(centavos: number, moneda: Moneda): string {
	const clave = `${moneda.codigo}:${moneda.decimales}`;
	let formateador = formateadores.get(clave);
	if (!formateador) {
		formateador = new Intl.NumberFormat('es-MX', {
			style: 'currency',
			currency: moneda.codigo,
			minimumFractionDigits: moneda.decimales,
			maximumFractionDigits: moneda.decimales
		});
		formateadores.set(clave, formateador);
	}
	// El divisor sale de los decimales de la moneda: un guarani no tiene
	// centavos, y dividir por cien lo mostraria cien veces mas barato.
	return formateador.format(centavos / 10 ** moneda.decimales);
}
