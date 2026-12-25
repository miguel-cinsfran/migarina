import type { MercanciaDePedido } from '$lib/datos/consultas/mercado';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';

const CLAVE = 'mercado';

export interface ListaGuardada {
	tandas: Record<string, string>;
	mercancias: MercanciaDePedido[];
	enCasa: Record<string, number>;
	marcados: Record<string, number>;
}

export function claveDe(tipo: 'ingrediente' | 'mercancia', id: string): string {
	return `${tipo}:${id}`;
}

function esNumeroPositivo(valor: unknown): valor is number {
	return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0;
}

function esMapaDeTextos(valor: unknown): valor is Record<string, string> {
	return (
		valor !== null &&
		typeof valor === 'object' &&
		!Array.isArray(valor) &&
		Object.values(valor).every((entrada) => typeof entrada === 'string')
	);
}

function esMapaDeNumeros(valor: unknown): valor is Record<string, number> {
	return (
		valor !== null &&
		typeof valor === 'object' &&
		!Array.isArray(valor) &&
		Object.values(valor).every(esNumeroPositivo)
	);
}

function esMercancias(valor: unknown): valor is MercanciaDePedido[] {
	return (
		Array.isArray(valor) &&
		valor.every(
			(entrada) =>
				entrada !== null &&
				typeof entrada === 'object' &&
				typeof (entrada as MercanciaDePedido).refId === 'string' &&
				typeof (entrada as MercanciaDePedido).nombre === 'string' &&
				esNumeroPositivo((entrada as MercanciaDePedido).cantidad)
		)
	);
}

function valida(valor: unknown): valor is ListaGuardada {
	if (valor === null || typeof valor !== 'object' || Array.isArray(valor)) return false;
	const lista = valor as Record<string, unknown>;
	return (
		esMapaDeTextos(lista.tandas) &&
		esMercancias(lista.mercancias) &&
		esMapaDeNumeros(lista.enCasa) &&
		esMapaDeNumeros(lista.marcados)
	);
}

export function leerListaGuardada(): ListaGuardada | null {
	let crudo: unknown;
	try {
		crudo = JSON.parse(leerTexto(CLAVE) ?? 'null');
	} catch {
		return null;
	}
	return valida(crudo) ? crudo : null;
}

export function guardarListaGuardada(lista: ListaGuardada): void {
	guardarTexto(CLAVE, JSON.stringify(lista));
}

export function borrarListaGuardada(): void {
	guardarTexto(CLAVE, 'null');
}
