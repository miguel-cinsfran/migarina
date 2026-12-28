import type { Pedido } from '$lib/datos/db';
import { M } from '$lib/mensajes/ui';
import { cuandoSeEntrega, fechaCorta, fechaDeEntregaLarga } from './fechas';

export const horaEnPalabras = M.pedidos.horaEnPalabras;

type PedidoParaEntrega = Pick<
	Pedido,
	'estado' | 'fechaEntrega' | 'horaEntrega' | 'lugarEntrega' | 'entregadoEn' | 'creadoEn'
>;

function horaCorta(hora: string): string {
	const coincidencia = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hora);
	if (!coincidencia) return '';
	const horas = Number(coincidencia[1]);
	return M.filasDePedidos.hora(`${horas % 12 || 12}:${coincidencia[2]}`, horas < 12);
}

export function momentoALaVista(pedido: PedidoParaEntrega, ahora: number): string {
	if (pedido.estado === 'entregado')
		return M.filasDePedidos.entregado(fechaCorta(pedido.entregadoEn ?? pedido.creadoEn, ahora));
	if (pedido.fechaEntrega === '') return M.filasDePedidos.sinFecha;
	const { momento, dia } = cuandoSeEntrega(pedido.fechaEntrega, ahora);
	if (momento === 'atrasado') return M.filasDePedidos.atrasado(dia);
	const hora = horaCorta(pedido.horaEntrega);
	if (momento === 'hoy') return hora || M.filasDePedidos.sinHora;
	if (momento === 'manana') return M.filasDePedidos.manana(hora);
	return M.filasDePedidos.otroDia(dia, hora);
}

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
