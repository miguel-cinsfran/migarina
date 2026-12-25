import { Capacitor } from '@capacitor/core';
import { Share } from '@capacitor/share';

export type ResultadoDeCompartir = 'compartido' | 'copiado' | 'cancelado' | 'fallo';

export type DepsDeCompartir = {
	esNativa?: () => boolean;
	compartirNativo?: (texto: string) => Promise<void>;
	compartirWeb?: ((texto: string) => Promise<void>) | null;
	copiar?: (texto: string) => Promise<void>;
};

function esCancelacion(error: unknown): boolean {
	if (typeof error !== 'object' || error === null) return false;
	if ('name' in error && (error as { name: unknown }).name === 'AbortError') return true;
	return (
		'message' in error &&
		typeof (error as { message: unknown }).message === 'string' &&
		(error as { message: string }).message.toLowerCase().includes('cancel')
	);
}

// En la aplicación nativa usa Share; en la web usa navigator.share si
// existe y si no copia al portapapeles. Cerrar el diálogo sin elegir
// lanza AbortError y se lee como cancelado.
export async function compartirTexto(
	texto: string,
	deps: DepsDeCompartir = {}
): Promise<ResultadoDeCompartir> {
	const esNativa =
		deps.esNativa ??
		(() => {
			try {
				return Capacitor.isNativePlatform();
			} catch {
				return false;
			}
		});
	const compartirNativo =
		deps.compartirNativo ?? ((valor: string) => Share.share({ text: valor }).then(() => undefined));
	let nativa: boolean;
	try {
		nativa = esNativa();
	} catch {
		return 'fallo';
	}
	if (nativa) {
		try {
			await compartirNativo(texto);
			return 'compartido';
		} catch (error) {
			return esCancelacion(error) ? 'cancelado' : 'fallo';
		}
	}
	const compartirWeb =
		deps.compartirWeb !== undefined
			? deps.compartirWeb
			: typeof navigator !== 'undefined' &&
				  'share' in navigator &&
				  typeof navigator.share === 'function'
				? (valor: string) => navigator.share({ text: valor }).then(() => undefined)
				: null;
	if (compartirWeb) {
		try {
			await compartirWeb(texto);
			return 'compartido';
		} catch (error) {
			return esCancelacion(error) ? 'cancelado' : 'fallo';
		}
	}
	const copiar =
		deps.copiar ??
		((valor: string) => {
			if (typeof navigator === 'undefined' || !navigator.clipboard) {
				return Promise.reject(new Error('Sin portapapeles'));
			}
			return navigator.clipboard.writeText(valor).then(() => undefined);
		});
	try {
		await copiar(texto);
		return 'copiado';
	} catch {
		return 'fallo';
	}
}
