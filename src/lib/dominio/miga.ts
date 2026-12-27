export type SeccionMiga =
	'inicio' | 'pedidos' | 'ingredientes' | 'recetas' | 'mercancias' | 'compras' | 'ajustes';

export type SuenoDeMiga = 'despierta' | 'adormilada' | 'acostada' | 'dormida';

export const GESTOS_MIGA = [
	'estirarse',
	'lamerse',
	'cabezada',
	'mirarCola',
	'olfatear',
	'amasar',
	'parpadearDespacio',
	'saltar',
	'accesorio',
	'revolcarse',
	'despertar',
	'maullar',
	'moverOrejas',
	'ladearCabeza',
	'saludar',
	'sacudirse',
	'mirarArriba',
	'agacharse',
	'ronronear',
	'estornudar',
	'rascarse',
	'relamerse',
	'guino',
	'mimar',
	'frotarse',
	'bostezar',
	'perseguirCola',
	'cazarMariposa',
	'hacerseBolita',
	'comerGalleta',
	'bailar',
	'dormitar',
	'adormecerse',
	'acostarse',
	'dormirse',
	'bienvenida'
] as const;

export type GestoMiga = (typeof GESTOS_MIGA)[number];

export type GestoConTexto = Exclude<GestoMiga, 'bienvenida'>;

export type AccesorioMiga = 'canasta' | 'harina' | 'cuchara' | 'caja' | 'ovillo';

export const ACCESORIO_DE_SECCION: Record<SeccionMiga, AccesorioMiga> = {
	inicio: 'ovillo',
	pedidos: 'canasta',
	ingredientes: 'harina',
	recetas: 'cuchara',
	mercancias: 'caja',
	compras: 'caja',
	ajustes: 'ovillo'
};

export const GESTOS_DE_ESPERA: readonly GestoConTexto[] = GESTOS_MIGA.filter(
	(gesto): gesto is GestoConTexto =>
		gesto !== 'revolcarse' &&
		gesto !== 'despertar' &&
		gesto !== 'dormitar' &&
		gesto !== 'adormecerse' &&
		gesto !== 'acostarse' &&
		gesto !== 'dormirse' &&
		gesto !== 'bienvenida'
);

const GESTOS_LARGOS = new Set<GestoMiga>([
	'bostezar',
	'perseguirCola',
	'cazarMariposa',
	'hacerseBolita',
	'comerGalleta',
	'bailar',
	'dormitar',
	'bienvenida',
	'estirarse',
	'revolcarse',
	'adormecerse',
	'acostarse',
	'dormirse'
]);

export const ENTRADA_MS = 1000;
export const REPOSO_MS = 8000;
export const PASO_DEL_SUENO_MS = 20000;
export const TOQUES_COSQUILLAS = 4;
export const VENTANA_COSQUILLAS_MS = 2500;

const MILISEGUNDOS_POR_DIA = 24 * 60 * 60 * 1000;

export function duracionDeGesto(gesto: GestoMiga): number {
	return GESTOS_LARGOS.has(gesto) ? 2400 : 1600;
}

export function esperaHastaElProximo(azar: () => number = Math.random): number {
	return Math.floor(20000 + azar() * 10000);
}

export function siguienteGesto<T>(
	elementos: readonly T[],
	pendientes: readonly T[],
	ultimo: T | null,
	azar: () => number = Math.random
): { elegido: T; pendientes: T[] } {
	let bolsa = [...pendientes];
	if (bolsa.length === 0) {
		bolsa = elementos.filter((elemento) => elemento !== ultimo);
		if (bolsa.length === 0) bolsa = [...elementos];
	}
	const indice = Math.min(Math.floor(azar() * bolsa.length), bolsa.length - 1);
	return { elegido: bolsa.splice(indice, 1)[0], pendientes: bolsa };
}

export function esCosquilla(toques: readonly number[], ahora: number): boolean {
	let recientes = 0;
	for (const marca of toques) {
		if (marca <= ahora && ahora - marca <= VENTANA_COSQUILLAS_MS) recientes++;
	}
	return recientes >= TOQUES_COSQUILLAS;
}

export function esDeNoche(ahora: number): boolean {
	const hora = new Date(ahora).getHours();
	return hora >= 22 || hora <= 5;
}

function diaLocalUTC(fecha: number): number {
	const local = new Date(fecha);
	return Date.UTC(local.getFullYear(), local.getMonth(), local.getDate());
}

export interface SituacionIngredientes {
	cantidad: number;
	masViejo: { nombre: string; dias: number } | null;
}

export function situacionDeIngredientes(
	ingredientes: { nombre: string; ultimoPrecio: number }[],
	ahora: number
): SituacionIngredientes {
	const hoyUTC = diaLocalUTC(ahora);
	let masViejo: { nombre: string; dias: number } | null = null;
	let fechaMasVieja = Infinity;
	for (const ingrediente of ingredientes) {
		const fechaUTC = diaLocalUTC(ingrediente.ultimoPrecio);
		if (fechaUTC < fechaMasVieja) {
			fechaMasVieja = fechaUTC;
			masViejo = {
				nombre: ingrediente.nombre,
				dias: Math.round((hoyUTC - fechaUTC) / MILISEGUNDOS_POR_DIA)
			};
		}
	}
	return { cantidad: ingredientes.length, masViejo };
}

export interface SituacionRecetas {
	cantidad: number;
	sinIngredientes: number;
}

export function situacionDeRecetas(
	recetas: { nombre: string; lineas: number }[]
): SituacionRecetas {
	return {
		cantidad: recetas.length,
		sinIngredientes: recetas.filter((receta) => receta.lineas === 0).length
	};
}

export interface SituacionMercancias {
	cantidad: number;
	masGanancia: { nombre: string; gananciaCentavos: number } | null;
}

export function situacionDeMercancias(
	mercancias: { nombre: string; gananciaCentavos: number | null }[]
): SituacionMercancias {
	let masGanancia: { nombre: string; gananciaCentavos: number } | null = null;
	for (const mercancia of mercancias) {
		const ganancia = mercancia.gananciaCentavos;
		if (ganancia === null || ganancia <= 0) continue;
		if (masGanancia === null || ganancia > masGanancia.gananciaCentavos) {
			masGanancia = { nombre: mercancia.nombre, gananciaCentavos: ganancia };
		}
	}
	return { cantidad: mercancias.length, masGanancia };
}

export interface ConteosMiga {
	ingredientes: number;
	recetas: number;
	mercancias: number;
	pedidos: number;
}

export function situacionDeAjustes(conteos: ConteosMiga): ConteosMiga {
	return conteos;
}

export interface PedidoParaProximaEntrega {
	estado: 'pendiente' | 'entregado';
	fechaEntrega: string;
	nombreCliente: string | null;
	creadoEn?: number;
}

export interface ProximaEntrega {
	nombre: string | null;
	dias: number;
}

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function proximaEntrega(
	pedidos: readonly PedidoParaProximaEntrega[],
	ahora: number
): ProximaEntrega | null {
	const local = new Date(ahora);
	const hoy = `${String(local.getFullYear()).padStart(4, '0')}-${String(
		local.getMonth() + 1
	).padStart(2, '0')}-${String(local.getDate()).padStart(2, '0')}`;
	const hoyUTC = diaLocalUTC(ahora);
	let mejor: ProximaEntrega | null = null;
	let mejorCreadoEn: number | undefined;
	for (const pedido of pedidos) {
		if (pedido.estado !== 'pendiente' || !FORMATO_FECHA.test(pedido.fechaEntrega)) continue;
		if (pedido.fechaEntrega < hoy) continue;
		const [anio, mes, dia] = pedido.fechaEntrega.split('-').map(Number);
		const dias = Math.round((Date.UTC(anio, mes - 1, dia) - hoyUTC) / MILISEGUNDOS_POR_DIA);
		const masCercana = mejor === null || dias < mejor.dias;
		const antesAnotado =
			mejor !== null &&
			dias === mejor.dias &&
			pedido.creadoEn !== undefined &&
			mejorCreadoEn !== undefined &&
			pedido.creadoEn < mejorCreadoEn;
		if (masCercana || antesAnotado) {
			mejor = { nombre: pedido.nombreCliente, dias };
			mejorCreadoEn = pedido.creadoEn;
		}
	}
	return mejor;
}

export interface CambioParaUltimoPrecio {
	nombre: string;
	fecha: number;
}

export function ultimoPrecioAnotado(
	cambios: readonly CambioParaUltimoPrecio[],
	ahora: number
): { nombre: string; dias: number } | null {
	const hoyUTC = diaLocalUTC(ahora);
	let ultimo: CambioParaUltimoPrecio | null = null;
	for (const cambio of cambios) {
		if (ultimo === null || cambio.fecha > ultimo.fecha) ultimo = cambio;
	}
	return ultimo === null
		? null
		: {
				nombre: ultimo.nombre,
				dias: Math.round((hoyUTC - diaLocalUTC(ultimo.fecha)) / MILISEGUNDOS_POR_DIA)
			};
}
