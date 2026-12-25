import { formatear } from '$lib/dominio/dinero';
import type { Moneda } from '$lib/dominio/tipos';

export type LineaDePresupuesto = {
	nombre: string;
	cantidad: number;
	precioUnitarioCentavos: number;
};

export type DatosDePresupuesto = {
	nombreCliente: string | null;
	nombreNegocio?: string;
	comoPagar?: string;
	entrega: string;
	lugar?: string;
	envioCentavos?: number;
	lineas: LineaDePresupuesto[];
	totalCentavos: number;
	pagadoCentavos: number;
	saldoCentavos: number;
};

const TEXTOS_DE_PRESUPUESTO = {
	presupuestoTitulo: 'Pedido',
	presupuestoTituloDe: (nombre: string) => `Pedido de ${nombre}`,
	presupuestoEntrega: (fecha: string) => `Entrega: ${fecha}`,
	presupuestoLugar: (lugar: string) => `Lugar: ${lugar}`,
	presupuestoEnvio: (importe: string) => `Envío: ${importe}`,
	presupuestoTotal: (total: string) => `Total: ${total}`,
	presupuestoPagado: (pagado: string) => `Pagado: ${pagado}`,
	presupuestoSaldo: (saldo: string) => `Falta pagar: ${saldo}`,
	presupuestoComoPagar: (comoPagar: string) => `Cómo pagar: ${comoPagar}`
};

export function textoDePresupuesto(datos: DatosDePresupuesto, moneda: Moneda): string {
	const renglones: string[] = [];
	if (datos.nombreNegocio?.trim()) renglones.push(datos.nombreNegocio.trim());
	renglones.push(
		datos.nombreCliente
			? TEXTOS_DE_PRESUPUESTO.presupuestoTituloDe(datos.nombreCliente)
			: TEXTOS_DE_PRESUPUESTO.presupuestoTitulo
	);
	if (datos.entrega !== '') renglones.push(TEXTOS_DE_PRESUPUESTO.presupuestoEntrega(datos.entrega));
	if (datos.lugar) renglones.push(TEXTOS_DE_PRESUPUESTO.presupuestoLugar(datos.lugar));
	for (const linea of datos.lineas) {
		const precio = formatear(linea.precioUnitarioCentavos, moneda);
		const subtotal = formatear(linea.precioUnitarioCentavos * linea.cantidad, moneda);
		renglones.push(`${linea.cantidad} ${linea.nombre} a ${precio}: ${subtotal}`);
	}
	if (datos.envioCentavos && datos.envioCentavos > 0)
		renglones.push(TEXTOS_DE_PRESUPUESTO.presupuestoEnvio(formatear(datos.envioCentavos, moneda)));
	renglones.push(TEXTOS_DE_PRESUPUESTO.presupuestoTotal(formatear(datos.totalCentavos, moneda)));
	if (datos.pagadoCentavos > 0) {
		const pagado = formatear(datos.pagadoCentavos, moneda);
		const saldo = formatear(datos.saldoCentavos, moneda);
		renglones.push(TEXTOS_DE_PRESUPUESTO.presupuestoPagado(pagado));
		renglones.push(TEXTOS_DE_PRESUPUESTO.presupuestoSaldo(saldo));
	}
	if (datos.comoPagar?.trim() && datos.saldoCentavos > 0)
		renglones.push(TEXTOS_DE_PRESUPUESTO.presupuestoComoPagar(datos.comoPagar.trim()));
	return renglones.join('\n');
}
