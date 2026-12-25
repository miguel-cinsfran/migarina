import { Capacitor } from '@capacitor/core';
import { Haptics } from '@capacitor/haptics';

export type TipoVibracion = 'corto' | 'doble' | 'error';

const patrones: Record<
	TipoVibracion,
	{ duracion: number; pausa: number; veces: number; web: number | number[] }
> = {
	corto: { duracion: 15, pausa: 0, veces: 1, web: 15 },
	doble: { duracion: 20, pausa: 60, veces: 2, web: [20, 60, 20] },
	error: { duracion: 30, pausa: 50, veces: 2, web: [30, 50, 30] }
};

export function vibrar(tipo: TipoVibracion): void {
	const patron = patrones[tipo];
	if (Capacitor.isNativePlatform()) {
		for (let vez = 0; vez < patron.veces; vez += 1) {
			setTimeout(
				() => {
					void Haptics.vibrate({ duration: patron.duracion }).catch(() => undefined);
				},
				vez * (patron.duracion + patron.pausa)
			);
		}
		return;
	}
	try {
		if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
			navigator.vibrate(patron.web);
		}
	} catch {
		// Un aparato sin vibrador puede fallar; el aviso y el sonido siguen igual.
	}
}
