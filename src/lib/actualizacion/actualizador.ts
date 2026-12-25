import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export type EstadoInstalacion = 'porConfirmar' | 'cancelada' | 'fallo';

export interface EstadoActualizador {
	puedeInstalar: boolean;
	puedeSola: boolean;
	redMedida: boolean;
	descargada: string;
}

export interface Actualizador {
	estado(): Promise<EstadoActualizador>;
	descargar(datos: { url: string; sha256: string }): Promise<void>;
	cancelar(): Promise<void>;
	instalar(datos: { sola: boolean; canal: string; titulo: string; texto: string }): Promise<void>;
	abrirPermiso(): Promise<{ puedeInstalar: boolean }>;
	addListener(
		eventName: 'progreso' | 'instalacion',
		escuchar: (datos: { porcentaje?: number; estado?: EstadoInstalacion }) => void
	): Promise<PluginListenerHandle>;
}

export const actualizador = registerPlugin<Actualizador>('Actualizador');
