import { esRaiz } from './secciones';

// Qué hace el atrás del teléfono según dónde está la persona.
export type AccionAtras =
	| { tipo: 'ir-a-inicio' }
	| { tipo: 'armar-doble-atras' }
	| { tipo: 'minimizar' }
	| { tipo: 'volver-pantalla' }
	| { tipo: 'atras-lineal' };

export const PLAZO_DOBLE_ATRAS_MS = 2000;

export function esRutaDePestana(ruta: string): boolean {
	return esRaiz(ruta);
}

export function decidirAccionAtras(
	esPestana: boolean,
	esInicio: boolean,
	armado: boolean,
	hayManejador: boolean
): AccionAtras {
	if (esPestana && esInicio) return armado ? { tipo: 'minimizar' } : { tipo: 'armar-doble-atras' };
	if (esPestana) return { tipo: 'ir-a-inicio' };
	if (hayManejador) return { tipo: 'volver-pantalla' };
	return { tipo: 'atras-lineal' };
}
