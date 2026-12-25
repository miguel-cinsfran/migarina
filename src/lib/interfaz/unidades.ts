import type { FamiliaUnidad } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';

export function unidadBaseDe(familia: FamiliaUnidad): string {
	if (familia === 'peso') return M.ingredientes.unidadPeso;
	if (familia === 'volumen') return M.ingredientes.unidadVolumen;
	return M.ingredientes.unidadConteo;
}
