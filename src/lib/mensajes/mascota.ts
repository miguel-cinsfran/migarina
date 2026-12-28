import { formatear } from '$lib/dominio/dinero';
import type { EstadoMascota } from '$lib/dominio/mascota';
import type { Moneda } from '$lib/dominio/tipos';
import { plural } from './plural';

export const TEXTOS_DE_MASCOTA = {
	aviso: (estado: EstadoMascota, moneda: Moneda) => {
		if (estado.pendientes === 0 && estado.porCobrarCantidad === 0)
			return 'No hay pedidos pendientes ni cobros por hacer.';
		const frases: string[] = [];
		if (estado.pasados > 0) {
			frases.push(
				`Tienes ${plural(estado.pasados, 'pedido pendiente', 'pedidos pendientes')}` +
					` con fecha de entrega pasada.`
			);
		} else if (estado.paraHoy > 0) {
			frases.push(`Tienes ${plural(estado.paraHoy, 'pedido', 'pedidos')} para entregar hoy.`);
		} else if (estado.pendientes > 0 && estado.proximoDias !== null) {
			frases.push(
				estado.proximoDias === 1
					? 'El próximo pedido se entrega mañana.'
					: `El próximo pedido se entrega en ${plural(estado.proximoDias, 'día', 'días')}.`
			);
		} else if (estado.pendientes > 0) {
			frases.push(`Tienes ${plural(estado.pendientes, 'pedido', 'pedidos')} sin fecha de entrega.`);
		} else {
			frases.push('No hay pedidos pendientes.');
		}
		if (estado.porCobrarCantidad > 0) {
			frases.push(
				`Falta cobrar ${formatear(estado.porCobrarCentavos, moneda)} de ` +
					`${plural(estado.porCobrarCantidad, 'pedido entregado', 'pedidos entregados')}.`
			);
		}
		return frases.join(' ');
	}
};
