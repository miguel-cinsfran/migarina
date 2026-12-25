import type { PreferenciaAspecto } from '$lib/aspecto/aspecto';
import { M } from '$lib/mensajes/ui';

export function etiquetaDeAspecto(preferencia: PreferenciaAspecto): string {
	if (preferencia === 'claro') return M.ajustes.aspecto.claroEtiqueta;
	if (preferencia === 'oscuro') return M.ajustes.aspecto.oscuroEtiqueta;
	if (preferencia === 'contraste') return M.ajustes.aspecto.contrasteEtiqueta;
	return M.ajustes.aspecto.sistemaEtiqueta;
}
