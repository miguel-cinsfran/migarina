import { cuandoSeEntrega } from '$lib/interfaz/fechas';
import { plural } from './plural';

export function textoDeTandas(tandas: number): string {
	const enteras = Math.floor(tandas);
	if (enteras === 0) return 'media tanda';
	const base = `${enteras} ${enteras === 1 ? 'tanda' : 'tandas'}`;
	return tandas - enteras === 0.5 ? `${base} y media` : base;
}

export const TEXTOS_DE_PREPARAR = {
	titulo: 'Qué preparar',
	vacio: 'No hay nada que preparar. Aparece al cargar pedidos con productos.',
	tituloDelDia: (dia: string, ahora: number): string => {
		if (dia === 'atrasado') return 'Atrasado';
		if (dia === '') return 'Sin fecha';
		const { momento, dia: enPalabras } = cuandoSeEntrega(dia, ahora);
		if (momento === 'hoy') return 'Hoy';
		if (momento === 'manana') return 'Mañana';
		return enPalabras.charAt(0).toUpperCase() + enPalabras.slice(1);
	},
	tituloDeProducto: (cantidad: number, nombre: string) => `${cantidad} ${nombre}`,
	valorTandas: (tandas: number, piezasPorTanda: number) =>
		`${textoDeTandas(tandas)} de ${piezasPorTanda}`,
	valorProximo: (dia: string, piezas: number) => `${dia}: ${plural(piezas, 'pieza', 'piezas')}`,
	nada: 'Nada'
};
