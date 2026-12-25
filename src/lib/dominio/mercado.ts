import { MEDIDAS_DE_FABRICA, cantidadEnBase } from './medidas';
import { costoDeLinea } from './costos';
import type { FamiliaUnidad, Ingrediente, LineaDeReceta, Medidas, Unidad } from './tipos';

export interface EntradaDeMercado {
	lineas: LineaDeReceta[];
	tandas: number;
}

export interface ItemDeMercado {
	ingredienteId: string;
	nombre: string;
	familia: FamiliaUnidad;
	cantidad: number;
	costoCc: number;
}

export interface NecesidadesDeCompra {
	items: ItemDeMercado[];
	totalCc: number;
	faltantes: string[];
}

export function tandasParaPiezas(piezas: number, piezasPorTanda: number): number {
	if (piezasPorTanda <= 0) return 0;
	if (piezas <= 0) return 0;
	return Math.ceil((piezas * 2) / piezasPorTanda) / 2;
}

function unidadBaseDe(familia: FamiliaUnidad): Unidad {
	if (familia === 'peso') return 'g';
	if (familia === 'volumen') return 'ml';
	return 'u';
}

export function necesidadesDeCompra(
	entradas: EntradaDeMercado[],
	ingredientes: Map<string, Ingrediente>,
	medidas: Medidas = MEDIDAS_DE_FABRICA
): NecesidadesDeCompra {
	const cantidades = new Map<string, number>();
	const faltantesSet = new Set<string>();
	for (const entrada of entradas) {
		if (entrada.tandas === 0) continue;
		for (const linea of entrada.lineas) {
			const ingrediente = ingredientes.get(linea.ingredienteId);
			if (!ingrediente) {
				faltantesSet.add(linea.ingredienteId);
				continue;
			}
			const convertida = cantidadEnBase(linea.cantidad, linea.unidad, ingrediente, medidas);
			if (convertida === null) {
				faltantesSet.add(linea.ingredienteId);
				continue;
			}
			const base = convertida * entrada.tandas;
			cantidades.set(linea.ingredienteId, (cantidades.get(linea.ingredienteId) ?? 0) + base);
		}
	}
	const items: ItemDeMercado[] = [];
	let totalCc = 0;
	for (const [ingredienteId, cantidad] of cantidades) {
		const ingrediente = ingredientes.get(ingredienteId);
		if (!ingrediente) continue;
		// El costo se calcula sobre la cantidad total, como una sola linea.
		const costoCc = costoDeLinea(
			ingrediente,
			{
				ingredienteId,
				cantidad,
				unidad: unidadBaseDe(ingrediente.familia)
			},
			medidas
		);
		items.push({
			ingredienteId,
			nombre: ingrediente.nombre,
			familia: ingrediente.familia,
			cantidad,
			costoCc
		});
		totalCc += costoCc;
	}
	items.sort((a, b) => a.nombre.localeCompare(b.nombre));
	return { items, totalCc, faltantes: [...faltantesSet] };
}
