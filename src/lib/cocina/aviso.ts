import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { M } from '$lib/mensajes/ui';

const ID = 9100;
const CANAL = {
	id: 'temporizador_cocina',
	name: M.cocina.canal,
	importance: 5 as const,
	sound: 'mascota_aviso.mp3',
	vibration: true
};

export interface AvisoDeTemporizador {
	recetaId: string;
	receta: string;
	texto: string;
	fin: number;
}

export async function programarAviso(
	temporizador: AvisoDeTemporizador,
	sigueVigente: () => boolean
): Promise<void> {
	if (!Capacitor.isNativePlatform()) return;
	try {
		const exacta = await LocalNotifications.checkExactNotificationSetting();
		try {
			await LocalNotifications.createChannel(CANAL);
		} catch {
			// Otras plataformas no tienen canales y el aviso se programa igual.
		}
		await LocalNotifications.cancel({ notifications: [{ id: ID }] });
		await LocalNotifications.schedule({
			notifications: [
				{
					id: ID,
					title: M.cocina.tituloAviso,
					body: M.cocina.avisoTemporizador(temporizador.texto, temporizador.receta),
					isExactNotification: exacta.exact_alarm === 'granted',
					schedule: { at: new Date(temporizador.fin + 2000), allowWhileIdle: true },
					sound: CANAL.sound,
					channelId: CANAL.id,
					extra: {
						destino: `/recetas/${temporizador.recetaId}/cocinar`
					}
				}
			]
		});
		if (!sigueVigente()) await cancelarAviso();
	} catch {
		// Un fallo del plugin nunca corta el temporizador.
	}
}

export async function cancelarAviso(): Promise<void> {
	if (!Capacitor.isNativePlatform()) return;
	try {
		await LocalNotifications.cancel({ notifications: [{ id: ID }] });
	} catch {
		// Un fallo del plugin nunca corta el temporizador.
	}
}
