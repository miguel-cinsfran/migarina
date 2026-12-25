import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';

const CLAVE = 'borradores';
const VENCIMIENTO_MS = 7 * 24 * 60 * 60 * 1000;

export type CamposDeBorrador = Record<string, string>;

export interface Borrador {
	campos: CamposDeBorrador;
	tocadoEn: number;
}

function valida(valor: unknown): valor is Borrador {
	if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return false;
	const campos = (valor as Borrador).campos;
	return (
		campos !== null &&
		typeof campos === 'object' &&
		!Array.isArray(campos) &&
		Object.keys(campos).length > 0 &&
		Object.values(campos).every((campo) => typeof campo === 'string') &&
		typeof (valor as Borrador).tocadoEn === 'number' &&
		Number.isFinite((valor as Borrador).tocadoEn)
	);
}

function leerGuardados(ahora: number): Record<string, Borrador> {
	let crudo: unknown;
	try {
		crudo = JSON.parse(leerTexto(CLAVE) ?? '{}');
	} catch {
		return {};
	}
	if (crudo === null || typeof crudo !== 'object' || Array.isArray(crudo)) return {};

	const guardados: Record<string, Borrador> = {};
	for (const [formulario, valor] of Object.entries(crudo)) {
		if (!valida(valor) || ahora - valor.tocadoEn > VENCIMIENTO_MS) continue;
		guardados[formulario] = valor;
	}
	return guardados;
}

export function leerBorrador(formulario: string, ahora = Date.now()): Borrador | null {
	return leerGuardados(ahora)[formulario] ?? null;
}

export function guardarBorrador(
	formulario: string,
	campos: CamposDeBorrador,
	ahora = Date.now()
): void {
	const guardados = leerGuardados(ahora);
	guardados[formulario] = { campos: { ...campos }, tocadoEn: ahora };
	guardarTexto(CLAVE, JSON.stringify(guardados));
}

export function borrarBorrador(formulario: string, ahora = Date.now()): void {
	const guardados = leerGuardados(ahora);
	delete guardados[formulario];
	guardarTexto(CLAVE, JSON.stringify(guardados));
}
