import {
	guardarInterruptor,
	guardarNivel,
	guardarTexto,
	leerInterruptor,
	leerNivel,
	leerTexto
} from './guardadas';
import { TEMAS_DE_SONIDO } from '../sonido/eventos';

export function interruptor(clave: string, fabrica: boolean) {
	return {
		clave,
		fabrica,
		leer: () => leerInterruptor(clave, fabrica),
		guardar: (valor: boolean) => guardarInterruptor(clave, valor)
	};
}

export function nivel(clave: string, fabrica: number) {
	return {
		clave,
		fabrica,
		leer: () => leerNivel(clave, fabrica),
		guardar: (valor: number) => guardarNivel(clave, valor)
	};
}

export function opcion<T extends string>(clave: string, opciones: readonly T[], fabrica: T) {
	return {
		clave,
		fabrica,
		leer: (): T => {
			const guardado = leerTexto(clave);
			return opciones.includes(guardado as T) ? (guardado as T) : fabrica;
		},
		guardar: (valor: T) => guardarTexto(clave, valor)
	};
}

export const AJUSTES = {
	aspecto: opcion('aspecto', ['sistema', 'claro', 'oscuro', 'contraste'], 'sistema'),
	animaciones: opcion('animaciones', ['sistema', 'activadas', 'desactivadas'], 'activadas'),
	efectos: {
		volumen: nivel('volumen-efectos', 1),
		tema: opcion('tema-sonidos', TEMAS_DE_SONIDO, 'reposteria')
	},
	musica: {
		activada: interruptor('musica-activada', true),
		volumen: nivel('musica-volumen', 0.15)
	},
	miga: {
		mostrar: interruptor('mostrar-miga', true),
		sonidos: interruptor('miga-sonidos', true),
		volumen: nivel('miga-volumen', 1),
		anunciarGestos: interruptor('miga-anunciar-gestos', true),
		movimiento: opcion('miga-movimiento', ['sola', 'toque', 'quieta'], 'sola')
	},
	actualizaciones: {
		modo: opcion('actualizaciones-modo', ['avisar', 'instalar', 'nunca'], 'avisar'),
		soloWifi: interruptor('actualizaciones-solo-wifi', true)
	},
	respaldo: {
		automatica: interruptor('copia-automatica', true)
	}
} as const;
