import type { Table } from 'dexie';
import { mismoNombre } from '$lib/dominio/buscar';

export class NombreRepetido extends Error {}

export async function verificarNombre<T extends { id: string; nombre: string }>(
	tabla: Table<T, string>,
	nombre: string,
	id?: string
): Promise<void> {
	const registros = await tabla.toArray();
	if (registros.some((registro) => registro.id !== id && mismoNombre(registro.nombre, nombre)))
		throw new NombreRepetido();
}

export function idNuevo(): string {
	return crypto.randomUUID();
}

export function turnoNuevo(existentes: { creadoEn?: number }[], ahora: number): number {
	let turno = ahora;
	for (const existente of existentes) {
		const candidato = (existente.creadoEn ?? 0) + 1;
		if (candidato > turno) turno = candidato;
	}
	return turno;
}

export function porTurno(
	a: { creadoEn?: number; id: string },
	b: { creadoEn?: number; id: string }
): number {
	return (a.creadoEn ?? 0) - (b.creadoEn ?? 0) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
