import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';

const CLAVE = 'cocina';
const VENCIMIENTO_MS = 12 * 60 * 60 * 1000;

export interface Sesion {
	tandas: number;
	indice: number;
	marcados: string[];
	tocadoEn: number;
}

function nueva(ahora: number): Sesion {
	return { tandas: 1, indice: 0, marcados: [], tocadoEn: ahora };
}

function valida(valor: unknown): valor is Sesion {
	return (
		valor !== null &&
		typeof valor === 'object' &&
		typeof (valor as Sesion).tandas === 'number' &&
		Number.isFinite((valor as Sesion).tandas) &&
		(valor as Sesion).tandas > 0 &&
		Number.isInteger((valor as Sesion).indice) &&
		(valor as Sesion).indice >= 0 &&
		Array.isArray((valor as Sesion).marcados) &&
		(valor as Sesion).marcados.every((marcado) => typeof marcado === 'string') &&
		typeof (valor as Sesion).tocadoEn === 'number' &&
		Number.isFinite((valor as Sesion).tocadoEn)
	);
}

function leerGuardadas(ahora: number): Record<string, Sesion> {
	let crudo: unknown;
	try {
		crudo = JSON.parse(leerTexto(CLAVE) ?? '{}');
	} catch {
		return {};
	}
	if (crudo === null || typeof crudo !== 'object' || Array.isArray(crudo)) return {};

	const guardadas: Record<string, Sesion> = {};
	for (const [recetaId, valor] of Object.entries(crudo)) {
		if (!valida(valor) || ahora - valor.tocadoEn > VENCIMIENTO_MS) continue;
		guardadas[recetaId] = valor;
	}
	return guardadas;
}

export function leerSesion(recetaId: string, ahora = Date.now()): Sesion {
	return leerGuardadas(ahora)[recetaId] ?? nueva(ahora);
}

export function guardarSesion(recetaId: string, sesion: Sesion, ahora = Date.now()): void {
	const guardadas = leerGuardadas(ahora);
	guardadas[recetaId] = sesion;
	guardarTexto(CLAVE, JSON.stringify(guardadas));
}

export function borrarSesion(recetaId: string, ahora = Date.now()): void {
	const guardadas = leerGuardadas(ahora);
	delete guardadas[recetaId];
	guardarTexto(CLAVE, JSON.stringify(guardadas));
}

export function sesionConTandas(
	sesion: Sesion,
	pedidas: number | null
): { sesion: Sesion; conservada: boolean } {
	if (pedidas === null) return { sesion, conservada: false };
	const avance = sesion.indice > 0 || sesion.marcados.length > 0;
	if (avance) return { sesion, conservada: pedidas !== sesion.tandas };
	return { sesion: { ...sesion, tandas: pedidas }, conservada: false };
}
