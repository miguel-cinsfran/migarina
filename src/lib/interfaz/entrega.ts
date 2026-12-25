import type { Pedido } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { cuandoSeEntrega, fechaCorta, fechaDeEntregaLarga } from './fechas';

export const horaEnPalabras = M.pedidos.horaEnPalabras;

type PedidoParaEntrega = Pick<
	Pedido,
	'estado' | 'fechaEntrega' | 'horaEntrega' | 'lugarEntrega' | 'entregadoEn' | 'creadoEn'
>;

export function textoDeEntrega(pedido: PedidoParaEntrega, ahora: number): string {
	if (pedido.estado === 'entregado')
		return M.pedidos.entregadoEl(fechaCorta(pedido.entregadoEn ?? pedido.creadoEn, ahora));
	if (pedido.fechaEntrega === '') return M.pedidos.sinFecha;
	const { momento, dia } = cuandoSeEntrega(pedido.fechaEntrega, ahora);
	const hora = pedido.horaEntrega === '' ? '' : ` ${horaEnPalabras(pedido.horaEntrega)}`;
	return M.pedidos.entregaCuando(momento, dia, hora);
}

export function textoDeEntregaConLugar(pedido: PedidoParaEntrega, ahora: number): string {
	const entrega = textoDeEntrega(pedido, ahora);
	return pedido.lugarEntrega === ''
		? entrega
		: `${entrega} ${M.pedidos.lugar(pedido.lugarEntrega)}`;
}

export function textoDeEntregaLarga(pedido: PedidoParaEntrega): string {
	if (pedido.fechaEntrega === '') return '';
	const fecha = fechaDeEntregaLarga(pedido.fechaEntrega);
	return pedido.horaEntrega === '' ? fecha : `${fecha} ${horaEnPalabras(pedido.horaEntrega)}`;
}
