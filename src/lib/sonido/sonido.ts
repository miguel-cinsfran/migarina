import { migaSeMuestra } from '../miga/presencia';
import { AJUSTES } from '../preferencias/ajustes';
import { vibrar } from '../haptica/vibrar';
import {
	familiaDe,
	rutasDe,
	rutasDeInterfaz,
	type Evento,
	type TemaDeSonidos,
	vibracionDeEvento
} from './eventos';
import { reproductorDeAudio, type Reproductor } from './reproductor';

// No se cargan todos al abrir: cada archivo queda decodificado en la memoria.
const AL_ABRIR = ['abrir', 'volver', 'seccion', 'ajuste'] as const;

export interface PreferenciasSonido {
	migaSonidos: boolean;
	volumenInterfaz: number;
	volumenMiga: number;
	tema: TemaDeSonidos;
}

function leerPreferencias(): PreferenciasSonido {
	return {
		migaSonidos: migaSeMuestra() && AJUSTES.miga.sonidos.leer(),
		volumenInterfaz: AJUSTES.efectos.volumen.leer(),
		volumenMiga: AJUSTES.miga.volumen.leer(),
		tema: AJUSTES.efectos.tema.leer()
	};
}

export function crearSonido(
	reproductor: Reproductor,
	habilitado: boolean,
	azar: () => number = Math.random,
	alReproducir?: (evento: Evento) => void,
	preferencias: () => PreferenciasSonido = leerPreferencias
) {
	let activo = habilitado;
	let ultimoTema: TemaDeSonidos | null = null;
	const cargados = new Map<
		string,
		{ reproducir(volumen: number, velocidad?: number): Promise<void> } | null
	>();
	const ultimas = new Map<Evento, number>();

	function cargar(ruta: string) {
		if (!cargados.has(ruta)) {
			try {
				cargados.set(ruta, reproductor.cargar(ruta));
			} catch {
				cargados.set(ruta, null);
			}
		}
		return cargados.get(ruta) ?? null;
	}

	function elegir(evento: Evento, tema: TemaDeSonidos) {
		const variantes = rutasDe(evento, tema);
		let indice = Math.min(variantes.length - 1, Math.floor(azar() * variantes.length));
		// Con varias variantes nunca se repite la misma dos veces seguidas.
		if (variantes.length > 1 && ultimas.get(evento) === indice) {
			indice = (indice + 1) % variantes.length;
		}
		ultimas.set(evento, indice);
		return variantes[indice];
	}

	function sonar(evento: Evento, forzar: boolean) {
		const familia = familiaDe(evento);
		const ajustes = preferencias();
		if (!forzar && (familia === 'interfaz' ? !activo : !ajustes.migaSonidos)) return;
		const volumen = familia === 'interfaz' ? ajustes.volumenInterfaz : ajustes.volumenMiga;
		const velocidad = familia === 'miga' ? 0.92 + azar() * 0.16 : 1;
		try {
			void cargar(elegir(evento, ajustes.tema))
				?.reproducir(volumen, velocidad)
				.catch(() => undefined);
		} catch {
			return;
		} finally {
			if (!forzar) alReproducir?.(evento);
		}
	}

	return {
		despertar() {
			const tema = preferencias().tema;
			if (ultimoTema === tema) return;
			ultimoTema = tema;
			[...new Set(AL_ABRIR.flatMap((evento) => rutasDeInterfaz[tema][evento]))].forEach(cargar);
		},
		reproducir(evento: Evento) {
			sonar(evento, false);
		},
		muestra(evento: Evento) {
			sonar(evento, true);
		},
		escuchar(ruta: string) {
			const volumen = preferencias().volumenMiga;
			try {
				void cargar(ruta)
					?.reproducir(volumen, 1)
					.catch(() => undefined);
			} catch {
				return;
			}
		},
		habilitar(valor: boolean) {
			activo = valor;
		}
	};
}

export const sonido = crearSonido(reproductorDeAudio, false, undefined, (evento) => {
	const tipo = vibracionDeEvento(evento);
	if (tipo) vibrar(tipo);
});
