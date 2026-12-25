import type { Dibujo } from './dibujos';

export type FamiliaUnidad = 'peso' | 'volumen' | 'conteo';

export type Unidad =
	'g' | 'kg' | 'ml' | 'l' | 'u' | 'docena' | 'taza' | 'cucharada' | 'cucharadita';

export interface Medidas {
	tazaMl: number;
	cucharadaMl: number;
	cucharaditaMl: number;
	uso: 'gramos' | 'tazas' | 'ambas';
}

export type UnidadDeRinde = 'g' | 'kg' | 'ml' | 'l' | 'u';

export interface RindeDeReceta {
	cantidad: number;
	unidad: UnidadDeRinde;
}

export interface Ingrediente {
	id: string;
	nombre: string;
	familia: FamiliaUnidad;
	cantidadBase: number;
	precioCentavos: number;
	gramosPorTaza?: number;
	costoCc?: number;
}

export interface LineaDeReceta {
	ingredienteId: string;
	cantidad: number;
	unidad: Unidad;
	esReceta?: true;
}

export interface Presentacion {
	id: string;
	nombre: string;
	piezas: number;
	precioCentavos: number;
}

export interface PresentacionDeLinea {
	id: string;
	nombre: string;
	piezas: number;
}

export interface Receta {
	id: string;
	nombre: string;
	piezas: number;
	recargoPorciento: number | null;
	precioFijoCentavos?: number;
	presentaciones?: Presentacion[];
	preparacion: string;
	minutosDeTrabajo?: number;
	rinde?: RindeDeReceta;
	soloDentro?: true;
	dibujo?: Dibujo;
}

export interface Trabajo {
	porHoraCentavos: number;
	gastosDelMesCentavos: number;
	horasDelMes: number;
}

export interface Decoracion {
	id: string;
	nombre: string;
	precioCentavos: number;
}

export interface GastoDeCompra {
	concepto: string;
	montoCentavos: number;
}

export type CadaDeGasto = 'tanda' | 'pieza';

export interface Moneda {
	codigo: string;
	decimales: number;
	multiploRedondeoCentavos: number;
}
