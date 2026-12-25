import type { Pedido } from '$lib/datos/db';
import { migaSeMuestra } from '$lib/miga/presencia';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { sonido } from '$lib/sonido/sonido';

export const DURACION_FESTEJO_MS = 1800;

let festejando = $state(false);
let plazo: ReturnType<typeof setTimeout> | undefined;

export function cierraElPedido(estado: Pedido['estado'], saldoCentavos: number): boolean {
	return estado === 'entregado' && saldoCentavos <= 0;
}

export function estaFestejando(): boolean {
	return festejando;
}

export function festejar(): boolean {
	if (!migaSeMuestra()) return false;
	festejando = true;
	if (plazo !== undefined) clearTimeout(plazo);
	plazo = setTimeout(() => {
		festejando = false;
		plazo = undefined;
	}, DURACION_FESTEJO_MS);
	if (AJUSTES.miga.sonidos.leer()) {
		sonido.reproducir('miga-festejo');
		return true;
	}
	return false;
}
