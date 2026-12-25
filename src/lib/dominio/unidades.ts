import type { FamiliaUnidad, Unidad } from './tipos';

export function familiaDe(unidad: Unidad): FamiliaUnidad | null {
	if (unidad === 'taza' || unidad === 'cucharada' || unidad === 'cucharadita') return null;
	if (unidad === 'g' || unidad === 'kg') return 'peso';
	if (unidad === 'ml' || unidad === 'l') return 'volumen';
	return 'conteo';
}

export function aUnidadBase(cantidad: number, unidad: Unidad): number {
	if (unidad === 'kg' || unidad === 'l') return cantidad * 1000;
	if (unidad === 'docena') return cantidad * 12;
	return cantidad;
}
