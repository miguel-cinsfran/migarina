import { LocalNotifications } from '@capacitor/local-notifications';
import { M } from '$lib/mensajes/ui';

const CANAL = {
	id: 'actualizaciones',
	name: M.actualizaciones.canal,
	importance: 3 as const
};

const ID_ACTUALIZACION = 9100;

export async function avisarVersion(
	version: string,
	momento: 'disponible' | 'lista'
): Promise<boolean> {
	try {
		const permiso = await LocalNotifications.checkPermissions();
		if (permiso.display !== 'granted') return false;
		try {
			await LocalNotifications.createChannel(CANAL);
		} catch {
			// Otras plataformas no tienen canales y el aviso se programa igual.
		}
		await LocalNotifications.schedule({
			notifications: [
				{
					id: ID_ACTUALIZACION,
					title: M.actualizaciones.avisoTitulo,
					body:
						momento === 'disponible'
							? M.actualizaciones.avisoDisponible(version)
							: M.actualizaciones.avisoLista(version),
					isExactNotification: false,
					channelId: CANAL.id,
					extra: { destino: '/ajustes/actualizaciones' }
				}
			]
		});
		return true;
	} catch {
		// Un fallo del plugin nunca debe romper la navegación.
		return false;
	}
}
