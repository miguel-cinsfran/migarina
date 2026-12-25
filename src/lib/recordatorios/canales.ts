import { LocalNotifications } from '@capacitor/local-notifications';
import type { SonidoDeAviso } from '$lib/dominio/recordatorios';
import { M } from '$lib/mensajes/ui';

type SonidoDeAvisoConArchivo = {
	canal: string;
	archivo: string;
	muestra: string;
};

export const SONIDOS_DE_AVISO: {
	[T in SonidoDeAviso]: T extends 'telefono' ? { canal: string } : SonidoDeAvisoConArchivo;
} = {
	agudos: {
		canal: 'recordatorios_miga',
		archivo: 'mascota_aviso.mp3',
		muestra: '/sonidos/mascota_aviso.mp3'
	},
	largo: {
		canal: 'recordatorios_largo',
		archivo: 'aviso_largo.mp3',
		muestra: '/sonidos/miga-maullido-2.mp3'
	},
	cerca: {
		canal: 'recordatorios_cerca',
		archivo: 'aviso_cerca.mp3',
		muestra: '/sonidos/miga-festejo-2.mp3'
	},
	telefono: { canal: 'recordatorios_telefono' }
};

export function sonidoEfectivo(elegido: SonidoDeAviso, conMiga: boolean): SonidoDeAviso {
	return conMiga ? elegido : 'telefono';
}

export async function prepararCanal(sonido: SonidoDeAviso): Promise<void> {
	for (const definicion of Object.values(SONIDOS_DE_AVISO)) {
		if (definicion.canal === SONIDOS_DE_AVISO[sonido].canal) continue;
		try {
			await LocalNotifications.deleteChannel({ id: definicion.canal });
		} catch {
			// El canal puede no existir o la plataforma no tener canales.
		}
	}
	try {
		await LocalNotifications.deleteChannel({ id: 'recordatorios' });
	} catch {
		// El canal viejo puede no existir o la plataforma no tener canales.
	}
	const elegido = SONIDOS_DE_AVISO[sonido];
	try {
		await LocalNotifications.createChannel({
			id: elegido.canal,
			name: M.recordatorios.canal,
			importance: 4 as const,
			vibration: true,
			...('archivo' in elegido ? { sound: elegido.archivo } : {})
		});
	} catch {
		// Otras plataformas no tienen canales y el aviso se programa igual.
	}
}
