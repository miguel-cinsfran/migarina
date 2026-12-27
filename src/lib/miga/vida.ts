import {
	GESTOS_DE_ESPERA,
	VENTANA_COSQUILLAS_MS,
	esCosquilla,
	siguienteGesto,
	type AccesorioMiga,
	type GestoConTexto,
	type GestoMiga,
	type SuenoDeMiga
} from '$lib/dominio/miga';
import { M } from '$lib/mensajes/ui';
import type { EscenaMiga } from './escena';

export type SonidoDeMiga =
	| 'toque'
	| 'accesorio'
	| 'cosquillas'
	| 'despierta'
	| 'dormida'
	| 'ronroneo'
	| 'olfatear'
	| 'lamer'
	| 'estornudo'
	| 'cascabel'
	| 'galleta'
	| 'festejo'
	| 'maullido';

export interface VidaMiga {
	toques: number[];
	sueno: SuenoDeMiga;
	tocadaDormida: boolean;
	ultimoGesto: GestoConTexto | null;
	pendientes: GestoConTexto[];
	esperasDormida: number;
	ultimoFueMudo: boolean;
	pendientesFrases: number[];
	ultimaFrase: number | null;
	formas: Record<string, number>;
}

export interface ReaccionMiga {
	vida: VidaMiga;
	gesto: GestoMiga | null;
	sonido: SonidoDeMiga | null;
	anuncio: string | null;
	urgente: boolean;
}

const SONIDO_DE_GESTO: Partial<Record<GestoMiga, SonidoDeMiga>> = {
	accesorio: 'accesorio',
	olfatear: 'olfatear',
	amasar: 'ronroneo',
	cabezada: 'ronroneo',
	ronronear: 'ronroneo',
	frotarse: 'ronroneo',
	hacerseBolita: 'ronroneo',
	parpadearDespacio: 'ronroneo',
	mimar: 'ronroneo',
	dormitar: 'dormida',
	lamerse: 'lamer',
	relamerse: 'lamer',
	estornudar: 'estornudo',
	sacudirse: 'cascabel',
	perseguirCola: 'cascabel',
	rascarse: 'cascabel',
	comerGalleta: 'galleta',
	saltar: 'festejo',
	bailar: 'festejo',
	maullar: 'maullido'
};

export function vidaInicial(sueno: SuenoDeMiga): VidaMiga {
	return {
		toques: [],
		sueno,
		tocadaDormida: false,
		ultimoGesto: null,
		pendientes: [],
		esperasDormida: 0,
		ultimoFueMudo: true,
		pendientesFrases: [],
		ultimaFrase: null,
		formas: {}
	};
}

export function textoDeMiga(vida: VidaMiga, escena: EscenaMiga): string {
	const estado = escena.estado ?? M.miga.descripcion;
	return vida.sueno === 'dormida' ? `${M.miga.dormida} ${estado}` : estado;
}

export function alEntrar(vida: VidaMiga): GestoMiga | null {
	return vida.sueno === 'despierta' ? 'accesorio' : null;
}

function siguienteForma(
	formas: readonly string[],
	vida: VidaMiga,
	clave: string,
	azar: () => number
): { texto: string; formas: Record<string, number> } {
	const indice =
		vida.formas[clave] ?? Math.min(Math.floor(azar() * formas.length), formas.length - 1);
	return {
		texto: formas[indice],
		formas: { ...vida.formas, [clave]: (indice + 1) % formas.length }
	};
}

function formasDe(gesto: GestoConTexto, accesorio: AccesorioMiga): readonly string[] {
	return gesto === 'accesorio' ? M.miga.accesorio[accesorio] : M.miga.gestos[gesto];
}

export function alTocar(
	vida: VidaMiga,
	escena: EscenaMiga,
	ahora: number,
	puedeSonar = false,
	seMueve = false,
	azar: () => number = Math.random
): ReaccionMiga {
	const toques = [...vida.toques, ahora].filter((marca) => ahora - marca <= VENTANA_COSQUILLAS_MS);
	if (vida.sueno === 'dormida') {
		if (vida.tocadaDormida) {
			const forma = siguienteForma(M.miga.gestos.despertar, vida, 'despertar', azar);
			return {
				vida: {
					...vida,
					toques,
					sueno: 'despierta',
					tocadaDormida: false,
					esperasDormida: 0,
					ultimoFueMudo: false,
					formas: forma.formas
				},
				gesto: 'despertar',
				sonido: 'despierta',
				anuncio: forma.texto,
				urgente: false
			};
		}
		const forma = siguienteForma(M.miga.gestos.dormitar, vida, 'dormitar', azar);
		return {
			vida: {
				...vida,
				toques,
				tocadaDormida: true,
				ultimoFueMudo: false,
				formas: forma.formas
			},
			gesto: 'dormitar',
			sonido: SONIDO_DE_GESTO['dormitar'] ?? 'toque',
			anuncio: forma.texto,
			urgente: false
		};
	}
	if (vida.sueno === 'acostada') {
		const forma = siguienteForma(M.miga.gestos.despertar, vida, 'despertar', azar);
		return {
			vida: {
				...vida,
				toques,
				sueno: 'despierta',
				tocadaDormida: false,
				esperasDormida: 0,
				ultimoFueMudo: false,
				formas: forma.formas
			},
			gesto: 'despertar',
			sonido: 'despierta',
			anuncio: forma.texto,
			urgente: false
		};
	}
	const base: VidaMiga = vida.sueno === 'adormilada' ? { ...vida, sueno: 'despierta' } : vida;
	if (esCosquilla(toques, ahora)) {
		const forma = siguienteForma(M.miga.gestos.revolcarse, base, 'revolcarse', azar);
		return {
			vida: { ...base, toques: [], ultimoFueMudo: false, formas: forma.formas },
			gesto: 'revolcarse',
			sonido: 'cosquillas',
			anuncio: forma.texto,
			urgente: false
		};
	}
	if (puedeSonar && !base.ultimoFueMudo && azar() < 0.3) {
		return {
			vida: { ...base, toques, ultimoFueMudo: true },
			gesto: 'maullar',
			sonido: 'maullido',
			anuncio: null,
			urgente: false
		};
	}
	const azarFrase = azar();
	if (!seMueve || azarFrase < 0.35) {
		const paso = siguienteGesto(
			escena.frases.map((_frase, indice) => indice),
			base.pendientesFrases,
			base.ultimaFrase,
			azar
		);
		const frase = escena.frases[paso.elegido];
		return {
			vida: {
				...base,
				toques,
				ultimoFueMudo: false,
				pendientesFrases: paso.pendientes,
				ultimaFrase: paso.elegido
			},
			gesto: seMueve ? frase.gesto : null,
			sonido: SONIDO_DE_GESTO[frase.gesto] ?? 'toque',
			anuncio: frase.texto,
			urgente: false
		};
	}
	const paso = siguienteGesto(GESTOS_DE_ESPERA, base.pendientes, base.ultimoGesto, azar);
	const gesto = paso.elegido;
	const forma = siguienteForma(formasDe(gesto, escena.accesorio), base, gesto, azar);
	return {
		vida: {
			...base,
			toques,
			ultimoFueMudo: false,
			pendientes: paso.pendientes,
			ultimoGesto: gesto,
			formas: forma.formas
		},
		gesto,
		sonido: SONIDO_DE_GESTO[gesto] ?? 'toque',
		anuncio: forma.texto,
		urgente: false
	};
}

export function alEsperar(
	vida: VidaMiga,
	accesorio: AccesorioMiga,
	anunciar: boolean,
	deNoche: boolean,
	azar: () => number = Math.random
): Omit<ReaccionMiga, 'sonido'> {
	if (!deNoche && vida.sueno !== 'despierta') {
		const forma = siguienteForma(M.miga.gestos.despertar, vida, 'despertar', azar);
		return {
			vida: {
				...vida,
				sueno: 'despierta',
				tocadaDormida: false,
				esperasDormida: 0,
				ultimoGesto: 'despertar',
				formas: forma.formas
			},
			gesto: 'despertar',
			anuncio: anunciar ? forma.texto : null,
			urgente: false
		};
	}
	if (vida.sueno === 'dormida') {
		const esperasDormida = vida.esperasDormida + 1;
		if (esperasDormida % 3 !== 0) {
			return { vida: { ...vida, esperasDormida }, gesto: null, anuncio: null, urgente: false };
		}
		const forma = siguienteForma(M.miga.gestos.dormitar, vida, 'dormitar', azar);
		return {
			vida: {
				...vida,
				esperasDormida,
				ultimoGesto: 'dormitar',
				formas: forma.formas
			},
			gesto: 'dormitar',
			anuncio: anunciar ? forma.texto : null,
			urgente: false
		};
	}
	if (vida.sueno === 'acostada') {
		const forma = siguienteForma(M.miga.gestos.dormirse, vida, 'dormirse', azar);
		return {
			vida: {
				...vida,
				sueno: 'dormida',
				esperasDormida: 0,
				tocadaDormida: false,
				ultimoGesto: 'dormirse',
				formas: forma.formas
			},
			gesto: 'dormirse',
			anuncio: anunciar ? forma.texto : null,
			urgente: true
		};
	}
	if (vida.sueno === 'adormilada') {
		const forma = siguienteForma(M.miga.gestos.acostarse, vida, 'acostarse', azar);
		return {
			vida: {
				...vida,
				sueno: 'acostada',
				ultimoGesto: 'acostarse',
				formas: forma.formas
			},
			gesto: 'acostarse',
			anuncio: anunciar ? forma.texto : null,
			urgente: true
		};
	}
	if (deNoche) {
		const forma = siguienteForma(M.miga.gestos.adormecerse, vida, 'adormecerse', azar);
		return {
			vida: {
				...vida,
				sueno: 'adormilada',
				ultimoGesto: 'adormecerse',
				formas: forma.formas
			},
			gesto: 'adormecerse',
			anuncio: anunciar ? forma.texto : null,
			urgente: true
		};
	}
	const paso = siguienteGesto(GESTOS_DE_ESPERA, vida.pendientes, vida.ultimoGesto, azar);
	const gesto = paso.elegido;
	const forma = siguienteForma(formasDe(gesto, accesorio), vida, gesto, azar);
	return {
		vida: {
			...vida,
			pendientes: paso.pendientes,
			ultimoGesto: gesto,
			formas: forma.formas
		},
		gesto,
		anuncio: anunciar ? forma.texto : null,
		urgente: false
	};
}
