import {
	GESTOS_DE_ESPERA,
	VENTANA_COSQUILLAS_MS,
	esCosquilla,
	esDeNoche,
	siguienteGesto,
	type AccesorioMiga,
	type GestoConTexto,
	type GestoMiga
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
	dormida: boolean;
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

export function vidaInicial(ahora: number): VidaMiga {
	return {
		toques: [],
		dormida: esDeNoche(ahora),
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
	return vida.dormida ? `${M.miga.dormida} ${estado}` : estado;
}

export function alEntrar(vida: VidaMiga): GestoMiga | null {
	return vida.dormida ? null : 'accesorio';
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
	if (vida.dormida) {
		if (vida.tocadaDormida) {
			const forma = siguienteForma(M.miga.gestos.despertar, vida, 'despertar', azar);
			return {
				vida: {
					...vida,
					toques,
					dormida: false,
					tocadaDormida: false,
					esperasDormida: 0,
					ultimoFueMudo: false,
					formas: forma.formas
				},
				gesto: 'despertar',
				sonido: 'despierta',
				anuncio: forma.texto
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
			anuncio: forma.texto
		};
	}
	if (esCosquilla(toques, ahora)) {
		const forma = siguienteForma(M.miga.gestos.revolcarse, vida, 'revolcarse', azar);
		return {
			vida: { ...vida, toques: [], ultimoFueMudo: false, formas: forma.formas },
			gesto: 'revolcarse',
			sonido: 'cosquillas',
			anuncio: forma.texto
		};
	}
	if (puedeSonar && !vida.ultimoFueMudo && azar() < 0.3) {
		return {
			vida: { ...vida, toques, ultimoFueMudo: true },
			gesto: 'maullar',
			sonido: 'maullido',
			anuncio: null
		};
	}
	const azarFrase = azar();
	if (!seMueve || azarFrase < 0.35) {
		const paso = siguienteGesto(
			escena.frases.map((_frase, indice) => indice),
			vida.pendientesFrases,
			vida.ultimaFrase,
			azar
		);
		const frase = escena.frases[paso.elegido];
		return {
			vida: {
				...vida,
				toques,
				ultimoFueMudo: false,
				pendientesFrases: paso.pendientes,
				ultimaFrase: paso.elegido
			},
			gesto: seMueve ? frase.gesto : null,
			sonido: SONIDO_DE_GESTO[frase.gesto] ?? 'toque',
			anuncio: frase.texto
		};
	}
	const paso = siguienteGesto(GESTOS_DE_ESPERA, vida.pendientes, vida.ultimoGesto, azar);
	const gesto = paso.elegido;
	const forma = siguienteForma(formasDe(gesto, escena.accesorio), vida, gesto, azar);
	return {
		vida: {
			...vida,
			toques,
			ultimoFueMudo: false,
			pendientes: paso.pendientes,
			ultimoGesto: gesto,
			formas: forma.formas
		},
		gesto,
		sonido: SONIDO_DE_GESTO[gesto] ?? 'toque',
		anuncio: forma.texto
	};
}

export function alEsperar(
	vida: VidaMiga,
	accesorio: AccesorioMiga,
	anunciar: boolean,
	azar: () => number = Math.random
): Omit<ReaccionMiga, 'sonido'> {
	if (vida.dormida) {
		const esperasDormida = vida.esperasDormida + 1;
		if (esperasDormida % 3 !== 0) {
			return { vida: { ...vida, esperasDormida }, gesto: null, anuncio: null };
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
			anuncio: anunciar ? forma.texto : null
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
		anuncio: anunciar ? forma.texto : null
	};
}
