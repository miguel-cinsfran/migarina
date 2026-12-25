import {
	ACCESORIO_DE_SECCION,
	type AccesorioMiga,
	type ConteosMiga,
	type GestoMiga,
	type ProximaEntrega,
	type SeccionMiga,
	type SituacionIngredientes,
	type SituacionMercancias,
	type SituacionRecetas
} from '$lib/dominio/miga';
import type { EstadoMascota } from '$lib/dominio/mascota';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from '$lib/mensajes/ui';

export interface FraseMiga {
	texto: string;
	gesto: GestoMiga;
}

export interface EscenaMiga {
	seccion: SeccionMiga;
	accesorio: AccesorioMiga;
	estado: string | null;
	frases: FraseMiga[];
}

function armarEscena(seccion: SeccionMiga, estado: string | null, atender = false): EscenaMiga {
	const accesorio = ACCESORIO_DE_SECCION[seccion];
	const frases: FraseMiga[] = [...M.miga.secciones[seccion]];
	if (estado !== null) {
		frases.push({ texto: M.miga.boton(estado), gesto: atender ? 'saltar' : 'cabezada' });
	}
	frases.push({ texto: M.miga.presentacion, gesto: 'mirarCola' });
	return { seccion, accesorio, estado, frases };
}

export function escenaDeInicio(estado: EstadoMascota, moneda: Moneda): EscenaMiga {
	const atender = estado.pasados > 0 || estado.paraHoy > 0 || estado.porCobrarCantidad > 0;
	return armarEscena('inicio', M.miga.inicio(estado, moneda), atender);
}

export function escenaDePedidos(proxima: ProximaEntrega | null): EscenaMiga {
	return armarEscena(
		'pedidos',
		proxima === null ? null : M.miga.pedidos(proxima),
		proxima !== null && proxima.dias <= 1
	);
}

export function escenaDeCompras(ultimo: { nombre: string; dias: number } | null): EscenaMiga {
	return armarEscena('compras', ultimo === null ? null : M.miga.compras(ultimo));
}

export function escenaDeIngredientes(situacion: SituacionIngredientes): EscenaMiga {
	const masViejo = situacion.masViejo;
	return armarEscena(
		'ingredientes',
		masViejo === null ? null : M.miga.ingredientes({ cantidad: situacion.cantidad, masViejo })
	);
}

export function escenaDeRecetas(situacion: SituacionRecetas): EscenaMiga {
	return armarEscena(
		'recetas',
		situacion.cantidad === 0 ? null : M.miga.recetas(situacion),
		situacion.sinIngredientes > 0
	);
}

export function escenaDeMercancias(situacion: SituacionMercancias, moneda: Moneda): EscenaMiga {
	return armarEscena(
		'mercancias',
		situacion.cantidad === 0 ? null : M.miga.mercancias(situacion, moneda)
	);
}

export function escenaDeAjustes(situacion: ConteosMiga): EscenaMiga {
	return armarEscena('ajustes', M.miga.ajustes(situacion));
}
