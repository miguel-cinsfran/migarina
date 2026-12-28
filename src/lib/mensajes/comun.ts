import { parteDeGanancia } from '$lib/dominio/costos';
import { aCc, aCentavos, formatear } from '$lib/dominio/dinero';
import type { Moneda } from '$lib/dominio/tipos';

export const TEXTOS_DE_COMUN = {
	botonCancelar: 'Cancelar',
	botonSiEliminar: 'Sí, borrar',
	botonQuitar: 'Quitar',
	botonVolver: 'Volver',
	avisoDobleAtras: 'Toca atrás otra vez para salir.',
	volverA: (seccion: string) => `Volver a ${seccion}`,
	botonGuardarCambios: 'Guardar cambios',
	botonAgregarGasto: 'Agregar gasto',
	botonMostrarMas: 'Mostrar más',
	etiquetaNombre: 'Nombre',
	etiquetaConcepto: 'Concepto',
	etiquetaMonto: 'Monto',
	etiquetaRecargoOpcional: 'Recargo propio, en por ciento, opcional',
	errorPrecioValido: 'Escribe un precio válido',
	errorCantidadPositiva: 'Escribe una cantidad mayor que cero',
	errorRecargoValido: 'Escribe un recargo válido',
	errorConceptoGasto: 'Escribe el concepto del gasto',
	errorNombreRepetido: 'Ese nombre ya está en uso. Escribe otro.',
	agregado: (nombre: string) => `Se agregó ${nombre}.`,
	tituloDe: (seccion: string) => `${seccion} - Migarina`,
	etiquetaPrecioDeVenta: 'Precio de venta',
	tituloPrecioDe: (nombre: string) => `Precio de ${nombre}`,
	comoSePoneElPrecio: 'Cómo se pone el precio',
	opcionConRecargo: 'Con recargo',
	opcionPrecioFijo: 'Precio fijo',
	ayudaRecargoGeneral: (recargo: number) => `Vacío usa el de Configuración: ${recargo} por ciento.`,
	cuestaCadaPieza: (importe: string) => `Cuesta ${importe} cada pieza.`,
	cuestaCadaUno: (importe: string) => `Cuesta ${importe} cada uno.`,
	ganancia: (importe: string, parte: number) =>
		`Ganas ${importe}, el ${parte} por ciento del precio.`,
	gananciaCorta: (importe: string) => `Ganas ${importe}.`,
	perdida: (importe: string) => `Pierdes ${importe} en cada venta.`,
	sinGanancia: 'No deja ganancia.',
	precioGuardado: (importe: string, ganancia = '') =>
		!importe
			? 'Precio guardado.'
			: ganancia
				? `Precio guardado: ${importe}. ${ganancia}`
				: `Precio guardado: ${importe}.`,
	nombreConDetalle: (nombre: string, detalle: string) => `${nombre}, ${detalle}`,
	valorFilaPrecioFijo: (importe: string) => `${importe}, fijo`,
	valorFilaConRecargo: (recargo: number | null) =>
		recargo !== null ? `Con recargo de ${recargo} por ciento` : 'Con el recargo de Configuración'
};

export function textoDeGanancia(
	precioCentavos: number,
	gananciaCc: number,
	moneda: Moneda
): string {
	const centavos = aCentavos(gananciaCc);
	if (centavos === 0) return TEXTOS_DE_COMUN.sinGanancia;
	if (centavos > 0)
		return TEXTOS_DE_COMUN.ganancia(
			formatear(centavos, moneda),
			parteDeGanancia(precioCentavos, aCc(precioCentavos) - gananciaCc)
		);
	return TEXTOS_DE_COMUN.perdida(formatear(-centavos, moneda));
}

export function textoDeGananciaCorta(gananciaCc: number, moneda: Moneda): string {
	const centavos = aCentavos(gananciaCc);
	if (centavos === 0) return TEXTOS_DE_COMUN.sinGanancia;
	if (centavos > 0) return TEXTOS_DE_COMUN.gananciaCorta(formatear(centavos, moneda));
	return TEXTOS_DE_COMUN.perdida(formatear(-centavos, moneda));
}
