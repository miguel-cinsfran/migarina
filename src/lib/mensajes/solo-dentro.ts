import { textoDeCantidad } from '$lib/dominio/recetario';
import type { Unidad } from '$lib/dominio/tipos';
import { textoDeTandas } from './preparar';

function textoDeTandasSoloDentro(tandas: number): string {
	const enteras = Math.floor(tandas);
	const fraccion = Math.round((tandas - enteras) * 100) / 100;
	if (fraccion === 0.25 || fraccion === 0.75) {
		const parte = fraccion === 0.25 ? 'un cuarto' : 'tres cuartos';
		return enteras === 0
			? `${parte} de tanda`
			: `${enteras} ${enteras === 1 ? 'tanda' : 'tandas'} y ${parte} de tanda`;
	}
	if (fraccion === 0 || fraccion === 0.5) return textoDeTandas(tandas);
	return `${String(Math.round(tandas * 100) / 100)} ${tandas === 1 ? 'tanda' : 'tandas'}`;
}

export const TEXTOS_DE_SOLO_DENTRO = {
	interruptor: 'Solo se usa dentro de otras',
	fichaLista: (nombre: string, costo: string, rinde: string) =>
		`${nombre}: ${costo ? `la tanda cuesta ${costo}` : 'costo incompleto'}, rinde ${rinde}.`,
	detalleLista: (costo: string, rinde: string) =>
		`${costo ? `La tanda cuesta ${costo}` : 'Costo incompleto'}, rinde ${rinde}.`,
	notaDeLista: 'la tanda',
	rinde: (cantidad: number, unidad: Unidad) => `Rinde ${textoDeCantidad(cantidad, unidad)}.`,
	costoTanda: (importe: string) => `La tanda cuesta ${importe}.`,
	valorFilaCostos: (importe: string, incompleto = false) =>
		incompleto
			? 'Costo incompleto'
			: importe
				? `Costo de la tanda: ${importe}`
				: 'Falta agregar ingredientes',
	valorFilaDatos: 'Nombre, rinde y preparación',
	resumenVacio: 'Esta receta no tiene ingredientes. El costo aparece al agregar uno.',
	prepararDe: (nombre: string) => `Preparar ${nombre}`,
	paraTandas: (tandas: number, cantidad: number, unidad: Unidad) =>
		`Para ${textoDeTandasSoloDentro(tandas)}. Salen ${textoDeCantidad(cantidad, unidad)}.`
};
