import { textoDeCantidad } from '$lib/dominio/recetario';
import type { Unidad } from '$lib/dominio/tipos';

const listaEnEspanol = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

export const TEXTOS_DE_RECETAS_DENTRO = {
	etiquetaRinde: 'Rinde, opcional',
	ayudaRinde: 'Para usarla dentro de otra receta. Pesa, mide o cuenta lo que sale de una tanda.',
	etiquetaUnidadDeRinde: 'Unidad de lo que rinde',
	errorRindeEntero: 'Escribe un número entero mayor que cero',
	errorCambiarRinde: (nombres: string[]) =>
		`La usan ${listaEnEspanol.format(nombres)}. Quítala de ahí primero.`,
	errorBorrarReceta: (nombres: string[]) =>
		`No se puede borrar: la usan ${listaEnEspanol.format(nombres)}.`,
	rindeMedida: (cantidad: number, unidad: Unidad) => `Rinde ${textoDeCantidad(cantidad, unidad)}.`,
	opcionDeReceta: (nombre: string) => `${nombre}, receta`
};
