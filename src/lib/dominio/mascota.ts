export interface PedidoDeMascota {
	estado: 'pendiente' | 'entregado';
	fechaEntrega: string;
	saldoCentavos: number;
}

export interface EstadoMascota {
	pendientes: number;
	pasados: number;
	paraHoy: number;
	sinFecha: number;
	proximoDias: number | null;
	porCobrarCantidad: number;
	porCobrarCentavos: number;
}

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MILISEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

function diaUTC(fecha: string): number | null {
	if (!FORMATO_FECHA.test(fecha)) return null;
	const [anio, mes, dia] = fecha.split('-').map(Number);
	return Date.UTC(anio, mes - 1, dia);
}

export function estadoDeMascota(pedidos: PedidoDeMascota[], ahora: number): EstadoMascota {
	const local = new Date(ahora);
	const hoy = `${String(local.getFullYear()).padStart(4, '0')}-${String(
		local.getMonth() + 1
	).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
	// La diferencia se mide en UTC para que el cambio de horario no la mueva.
	const hoyUTC = Date.UTC(local.getFullYear(), local.getMonth(), local.getDate());
	let pendientes = 0;
	let pasados = 0;
	let paraHoy = 0;
	let sinFecha = 0;
	let proximoDias: number | null = null;
	let porCobrarCantidad = 0;
	let porCobrarCentavos = 0;
	for (const pedido of pedidos) {
		if (pedido.estado === 'entregado') {
			if (pedido.saldoCentavos > 0) {
				porCobrarCantidad++;
				porCobrarCentavos += pedido.saldoCentavos;
			}
			continue;
		}
		pendientes++;
		const dia = diaUTC(pedido.fechaEntrega);
		if (dia === null) {
			sinFecha++;
			continue;
		}
		if (pedido.fechaEntrega < hoy) pasados++;
		else if (pedido.fechaEntrega === hoy) paraHoy++;
		if (pedido.fechaEntrega >= hoy) {
			const dias = Math.round((dia - hoyUTC) / MILISEGUNDOS_POR_DIA);
			if (proximoDias === null || dias < proximoDias) proximoDias = dias;
		}
	}
	return {
		pendientes,
		pasados,
		paraHoy,
		sinFecha,
		proximoDias,
		porCobrarCantidad,
		porCobrarCentavos
	};
}
