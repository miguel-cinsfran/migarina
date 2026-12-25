// La preferencia de aspecto vive en el telefono, junto a la aplicacion:
// 'sistema' sigue al claro u oscuro del telefono, el resto fija un tema.
import { AJUSTES } from '$lib/preferencias/ajustes';

export type PreferenciaAspecto = 'sistema' | 'claro' | 'oscuro' | 'contraste';
export type TemaAspecto = 'claro' | 'oscuro' | 'contraste';

export const CLAVE_ASPECTO = AJUSTES.aspecto.clave;

export const FONDOS_TEMA: Record<TemaAspecto, string> = {
	claro: '#fbf6ee',
	oscuro: '#1d1814',
	contraste: '#000000'
};

export function leerAspecto(): PreferenciaAspecto {
	return AJUSTES.aspecto.leer();
}

export function guardarAspecto(preferencia: PreferenciaAspecto): void {
	AJUSTES.aspecto.guardar(preferencia);
}

export function resolverTemaAspecto(
	preferencia: PreferenciaAspecto,
	sistemaEnOscuro: boolean
): TemaAspecto {
	if (preferencia !== 'sistema') return preferencia;
	return sistemaEnOscuro ? 'oscuro' : 'claro';
}

export function aplicarTema(tema: TemaAspecto): void {
	try {
		document.documentElement.setAttribute('data-tema', tema);
		document.querySelector('meta[name="theme-color"]')?.setAttribute('content', FONDOS_TEMA[tema]);
	} catch {
		return;
	}
}

function telefonoEnOscuro(): boolean {
	try {
		return matchMedia('(prefers-color-scheme: dark)').matches;
	} catch {
		return false;
	}
}

export function aplicarPreferenciaAspecto(): void {
	aplicarTema(resolverTemaAspecto(leerAspecto(), telefonoEnOscuro()));
}

export function iniciarEscuchaSistema(): () => void {
	let consulta: MediaQueryList;
	try {
		consulta = matchMedia('(prefers-color-scheme: dark)');
	} catch {
		return () => undefined;
	}
	const alCambiar = () => {
		if (leerAspecto() === 'sistema') aplicarPreferenciaAspecto();
	};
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
