import { anunciarAssertive, anunciarConFocoQuieto, hayAvisoEnEspera } from './live-region';

export type TipoAviso = 'exito' | 'error';

export interface Aviso {
	mensaje: string;
	tipo: TipoAviso;
	id: number;
}

let aviso = $state<Aviso | null>(null);
let contador = 0;
let ultimoAvisoEn: number | null = null;

export function avisar(mensaje: string, tipo: TipoAviso = 'exito'): void {
	if (mensaje === '') return;
	contador += 1;
	ultimoAvisoEn = Date.now();
	aviso = { mensaje, tipo, id: contador };
	if (tipo === 'error') anunciarAssertive(mensaje);
	else anunciarConFocoQuieto(mensaje);
}

export function huboAvisoReciente(): boolean {
	return hayAvisoEnEspera() || (ultimoAvisoEn !== null && Date.now() - ultimoAvisoEn < 1000);
}

export function obtenerAvisoVisible(): Aviso | null {
	return aviso;
}

export function limpiarAvisoVisible(): void {
	aviso = null;
}

export function resetearAvisoVisible(): void {
	aviso = null;
	ultimoAvisoEn = null;
}
