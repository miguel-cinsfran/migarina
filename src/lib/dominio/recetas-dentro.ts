import { MEDIDAS_DE_FABRICA, cantidadEnBase } from './medidas';
import type { EntradaDeMercado } from './mercado';
import type { Ingrediente, LineaDeReceta, Medidas, Receta, Unidad } from './tipos';
import { aUnidadBase, familiaDe } from './unidades';

export function incluye(
	recetaId: string,
	buscada: string,
	lineasPorReceta: Map<string, LineaDeReceta[]>
): boolean {
	const visitadas = new Set<string>();
	const pendientes = [recetaId];
	while (pendientes.length > 0) {
		const actual = pendientes.pop()!;
		if (visitadas.has(actual)) continue;
		visitadas.add(actual);
		for (const linea of lineasPorReceta.get(actual) ?? []) {
			if (!linea.esReceta) continue;
			if (linea.ingredienteId === buscada) return true;
			pendientes.push(linea.ingredienteId);
		}
	}
	return false;
}

export function comoIngrediente(receta: Receta, costoTandaCc: number): Ingrediente {
	const rinde = receta.rinde;
	if (!rinde) throw new Error(`La receta ${receta.nombre} no rinde`);
	const unidad = rinde.unidad;
	return {
		id: receta.id,
		nombre: receta.nombre,
		familia: familiaDe(unidad) ?? 'peso',
		cantidadBase: aUnidadBase(rinde.cantidad, unidad),
		precioCentavos: Math.round(costoTandaCc / 100),
		costoCc: costoTandaCc
	};
}

export function tandasDeAdentro(
	cantidad: number,
	unidad: Unidad,
	receta: Receta,
	medidas: Medidas = MEDIDAS_DE_FABRICA
): number | null {
	if (!receta.rinde) return null;
	const usada = cantidadEnBase(cantidad, unidad, comoIngrediente(receta, 0), medidas);
	const rindeBase = aUnidadBase(receta.rinde.cantidad, receta.rinde.unidad);
	if (usada === null || usada <= 0 || rindeBase <= 0) return null;
	const centesimas = Math.round((usada / rindeBase) * 100 * 1e6) / 1e6;
	return Math.max(0.01, Math.ceil(centesimas) / 100);
}

export function entradasDeCompra(
	recetaId: string,
	tandas: number,
	recetas: Map<string, Receta>,
	lineasPorReceta: Map<string, LineaDeReceta[]>,
	medidas: Medidas = MEDIDAS_DE_FABRICA
): EntradaDeMercado[] {
	const entradas: EntradaDeMercado[] = [];
	const enCurso = new Set<string>();

	function recorrer(id: string, tandasDeEsta: number) {
		if (tandasDeEsta <= 0 || enCurso.has(id)) return;
		enCurso.add(id);
		try {
			const receta = recetas.get(id);
			if (!receta) return;
			const entrada: EntradaDeMercado = { lineas: [], tandas: tandasDeEsta };
			entradas.push(entrada);
			for (const linea of lineasPorReceta.get(id) ?? []) {
				if (!linea.esReceta) {
					entrada.lineas.push(linea);
					continue;
				}
				const interior = recetas.get(linea.ingredienteId);
				const usada = interior?.rinde
					? cantidadEnBase(linea.cantidad, linea.unidad, comoIngrediente(interior, 0), medidas)
					: null;
				const rindeBase = interior?.rinde
					? aUnidadBase(interior.rinde.cantidad, interior.rinde.unidad)
					: 0;
				if (
					!interior?.rinde ||
					usada === null ||
					usada <= 0 ||
					rindeBase <= 0 ||
					enCurso.has(linea.ingredienteId)
				) {
					entrada.lineas.push(linea);
					continue;
				}
				recorrer(linea.ingredienteId, (tandasDeEsta * usada) / rindeBase);
			}
		} finally {
			enCurso.delete(id);
		}
	}

	recorrer(recetaId, tandas);
	return entradas;
}
