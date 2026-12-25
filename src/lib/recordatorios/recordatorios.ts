import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { LocalNotifications, type ActionPerformed } from '@capacitor/local-notifications';
import { liveQuery, type Subscription } from 'dexie';
import { db } from '$lib/datos/db';
import { obtenerAjustes } from '$lib/datos/consultas/ajustes';
import { listarPedidos } from '$lib/datos/consultas/pedidos';
import { formatear } from '$lib/dominio/dinero';
import { horaEnPalabras } from '$lib/interfaz/entrega';
import {
	completarRecordatorios,
	programarRecordatorios,
	type AvisoProgramado
} from '$lib/dominio/recordatorios';
import { migaSeMuestra } from '$lib/miga/presencia';
import { M } from '$lib/mensajes/ui';
import type { Moneda } from '$lib/dominio/tipos';
import { prepararCanal, SONIDOS_DE_AVISO, sonidoEfectivo } from './canales';

const ID_PRUEBA = 9000;
export const PRIMER_ID_AJENO = 1000;
const PLAZO_VIGILANCIA_MS = 400;

export function esNativo(): boolean {
	return Capacitor.isNativePlatform();
}

export async function pedirPermisoDeAvisos(): Promise<boolean> {
	if (!esNativo()) return false;
	const permiso = await LocalNotifications.requestPermissions();
	return permiso.display === 'granted';
}

function textosDe(aviso: AvisoProgramado, moneda: Moneda): { title: string; body: string } {
	if (aviso.tipo === 'entrega') {
		const hora = aviso.horaEntrega === '' ? '' : horaEnPalabras(aviso.horaEntrega);
		return {
			title: M.recordatorios.tituloAvisoEntregas,
			body:
				aviso.momento === 'manana'
					? M.recordatorios.avisoEntregaManana(aviso.nombreCliente, hora)
					: M.recordatorios.avisoEntregaHoy(aviso.nombreCliente, hora)
		};
	}
	if (aviso.tipo === 'cobro') {
		return {
			title: M.recordatorios.tituloAvisoCobros,
			body: M.recordatorios.avisoCobros(aviso.cantidad, formatear(aviso.totalCentavos, moneda))
		};
	}
	return { title: M.recordatorios.tituloAvisoRespaldo, body: M.recordatorios.avisoRespaldo };
}

function destinoDe(aviso: AvisoProgramado): string {
	if (aviso.tipo === 'entrega') return `/pedidos/${aviso.pedidoId}`;
	if (aviso.tipo === 'cobro') return '/pedidos/por-cobrar';
	return '/ajustes/respaldo';
}

export async function sincronizarRecordatorios(): Promise<void> {
	if (!esNativo()) return;
	try {
		const ajustes = await obtenerAjustes();
		const pedidos = await listarPedidos();
		const pendientes = await LocalNotifications.getPending();
		const aCancelar = pendientes.notifications
			.filter((notificacion) => notificacion.id < PRIMER_ID_AJENO)
			.map((notificacion) => ({ id: notificacion.id }));
		if (aCancelar.length > 0) {
			await LocalNotifications.cancel({ notifications: aCancelar });
		}

		const recordatorios = ajustes.recordatorios;
		if (!recordatorios.entregas && !recordatorios.cobros && !recordatorios.respaldo) return;
		const permiso = await LocalNotifications.checkPermissions();
		if (permiso.display !== 'granted') return;

		const completo = completarRecordatorios(recordatorios);
		const efectivo = sonidoEfectivo(completo.sonido, migaSeMuestra());
		const sonido = SONIDOS_DE_AVISO[efectivo];
		await prepararCanal(efectivo);
		const avisos = programarRecordatorios(pedidos, completo, Date.now());
		await LocalNotifications.schedule({
			notifications: avisos.map((aviso) => {
				const textos = textosDe(aviso, ajustes.moneda);
				return {
					id: aviso.id,
					title: textos.title,
					body: textos.body,
					isExactNotification: false,
					schedule: { at: new Date(aviso.fecha), allowWhileIdle: true },
					...('archivo' in sonido ? { sound: sonido.archivo } : {}),
					channelId: sonido.canal,
					extra: { destino: destinoDe(aviso) }
				};
			})
		});
	} catch {
		// Un fallo del plugin nunca debe romper la navegación.
	}
}

export async function probarAviso(
	ahora = Date.now()
): Promise<'programado' | 'sinPermiso' | 'noDisponible' | 'fallo'> {
	if (!esNativo()) return 'noDisponible';
	try {
		const permiso = await LocalNotifications.checkPermissions();
		if (permiso.display !== 'granted') {
			const pedido = await LocalNotifications.requestPermissions();
			if (pedido.display !== 'granted') return 'sinPermiso';
		}
		const ajustes = await obtenerAjustes();
		const completo = completarRecordatorios(ajustes.recordatorios);
		const efectivo = sonidoEfectivo(completo.sonido, migaSeMuestra());
		const sonido = SONIDOS_DE_AVISO[efectivo];
		await prepararCanal(efectivo);
		await LocalNotifications.schedule({
			notifications: [
				{
					id: ID_PRUEBA,
					title: M.recordatorios.tituloAvisoPrueba,
					body: M.recordatorios.avisoPrueba,
					isExactNotification: false,
					schedule: { at: new Date(ahora + 3000), allowWhileIdle: true },
					...('archivo' in sonido ? { sound: sonido.archivo } : {}),
					channelId: sonido.canal
				}
			]
		});
		return 'programado';
	} catch {
		return 'fallo';
	}
}

export function vigilarRecordatorios(): () => void {
	if (!esNativo()) return () => undefined;
	let activo = true;
	let temporizador: ReturnType<typeof setTimeout> | undefined;
	let corriendo = false;
	let otraCorrida = false;

	const ejecutar = async () => {
		if (corriendo) {
			otraCorrida = true;
			return;
		}
		corriendo = true;
		try {
			await sincronizarRecordatorios();
		} finally {
			corriendo = false;
		}
		if (activo && otraCorrida) {
			otraCorrida = false;
			void ejecutar();
		}
	};

	const alCambiar = () => {
		if (!activo) return;
		if (corriendo) {
			otraCorrida = true;
			return;
		}
		if (temporizador !== undefined) clearTimeout(temporizador);
		temporizador = setTimeout(() => {
			temporizador = undefined;
			void ejecutar();
		}, PLAZO_VIGILANCIA_MS);
	};

	const pedidos: Subscription = liveQuery(() => listarPedidos()).subscribe({
		next: alCambiar,
		error: () => undefined
	});
	const ajustes: Subscription = liveQuery(() => db.ajustes.toArray()).subscribe({
		next: alCambiar,
		error: () => undefined
	});

	const alHacerseVisible = () => {
		if (document.visibilityState === 'visible') alCambiar();
	};
	document.addEventListener('visibilitychange', alHacerseVisible);

	return () => {
		activo = false;
		if (temporizador !== undefined) clearTimeout(temporizador);
		pedidos.unsubscribe();
		ajustes.unsubscribe();
		document.removeEventListener('visibilitychange', alHacerseVisible);
	};
}

export function escucharToquesDeAvisos(abrir: (destino: string) => void): () => void {
	if (!esNativo()) return () => undefined;
	let vivo = true;
	let manejador: PluginListenerHandle | undefined;

	void LocalNotifications.addListener(
		'localNotificationActionPerformed',
		(accion: ActionPerformed) => {
			const destino = accion.notification.extra?.destino;
			if (typeof destino === 'string' && /^\/(?!\/)/.test(destino)) abrir(destino);
		}
	)
		.then((suscripcion) => {
			if (vivo) manejador = suscripcion;
			else void suscripcion.remove().catch(() => undefined);
		})
		.catch(() => undefined);

	return () => {
		vivo = false;
		if (manejador) void manejador.remove().catch(() => undefined);
	};
}
