import { esDeNoche, type SuenoDeMiga } from '$lib/dominio/miga';

let recordado: SuenoDeMiga = 'despierta';

export function suenoAlEntrar(ahora: number): SuenoDeMiga {
	if (!esDeNoche(ahora)) {
		recordado = 'despierta';
		return 'despierta';
	}
	return recordado;
}

export function recordarSueno(sueno: SuenoDeMiga): void {
	recordado = sueno;
}
