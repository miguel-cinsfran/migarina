import type { ItemDeMercado, NecesidadesDeCompra } from './mercado';

export interface LoQueFaltaComprar extends NecesidadesDeCompra {
	alcanzan: string[];
}

export function loQueFaltaComprar(
	necesidades: NecesidadesDeCompra,
	enCasa: Record<string, number>
): LoQueFaltaComprar {
	const items: ItemDeMercado[] = [];
	const alcanzan: string[] = [];
	let totalCc = 0;

	for (const item of necesidades.items) {
		const hay = enCasa[item.ingredienteId] ?? 0;
		if (hay >= item.cantidad) {
			alcanzan.push(item.nombre);
			continue;
		}
		const cantidad = Math.max(0, item.cantidad - hay);
		const costoCc = item.cantidad > 0 ? Math.round((item.costoCc * cantidad) / item.cantidad) : 0;
		items.push({ ...item, cantidad, costoCc });
		totalCc += costoCc;
	}

	return { items, totalCc, faltantes: necesidades.faltantes, alcanzan };
}

export function estaMarcado(cantidad: number, cantidadAlMarcar: number | undefined): boolean {
	return cantidadAlMarcar !== undefined && cantidad <= cantidadAlMarcar;
}
