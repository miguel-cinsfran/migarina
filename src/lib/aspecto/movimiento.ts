import { AJUSTES } from '$lib/preferencias/ajustes';
import { leerTexto } from '$lib/preferencias/guardadas';

// La preferencia de animaciones manda salvo en 'sistema', donde manda el
// teléfono. El guion de app.html repite esta regla antes del primer cuadro
// para que no se vea una animación inicial.
export const CLAVE_QUITAR_ANIMACIONES = 'quitar-animaciones';

export type PreferenciaAnimaciones = 'sistema' | 'activadas' | 'desactivadas';

export function leerAnimaciones(): PreferenciaAnimaciones {
	const nueva = leerTexto(AJUSTES.animaciones.clave);
	if (nueva !== null) return AJUSTES.animaciones.leer();
	return leerTexto(CLAVE_QUITAR_ANIMACIONES) === 'true'
		? 'desactivadas'
		: AJUSTES.animaciones.fabrica;
}

export function guardarAnimaciones(valor: PreferenciaAnimaciones): void {
	AJUSTES.animaciones.guardar(valor);
	try {
		localStorage.removeItem(CLAVE_QUITAR_ANIMACIONES);
	} catch {
		return;
	}
}

export function sistemaReduceMovimiento(): boolean {
	try {
		return matchMedia('(prefers-reduced-motion: reduce)').matches;
	} catch {
		return false;
	}
}

export function resolverMovimiento(
	preferencia: PreferenciaAnimaciones,
	sistemaReduce: boolean
): boolean {
	if (preferencia === 'activadas') return true;
	if (preferencia === 'desactivadas') return false;
	return !sistemaReduce;
}

export function hayMovimiento(): boolean {
	return resolverMovimiento(leerAnimaciones(), sistemaReduceMovimiento());
}

export function aplicarMovimiento(): void {
	const estado = hayMovimiento() ? 'activo' : 'quieto';
	try {
		document.documentElement.setAttribute('data-movimiento', estado);
	} catch {
		return;
	}
}

export function iniciarEscuchaMovimiento(): () => void {
	let consulta: MediaQueryList;
	try {
		consulta = matchMedia('(prefers-reduced-motion: reduce)');
	} catch {
		return () => undefined;
	}
	const alCambiar = () => aplicarMovimiento();
	try {
		consulta.addEventListener('change', alCambiar);
	} catch {
		return () => undefined;
	}
	return () => {
		try {
			consulta.removeEventListener('change', alCambiar);
		} catch {
			return;
		}
	};
}
