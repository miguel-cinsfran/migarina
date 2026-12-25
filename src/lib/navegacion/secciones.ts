export type ClaveSeccion = 'inicio' | 'pedidos' | 'recetas' | 'compras' | 'ajustes';

export interface Seccion {
	clave: ClaveSeccion;
	ruta: string;
	prefijos: readonly string[];
}

export const SECCIONES: readonly Seccion[] = [
	{ clave: 'inicio', ruta: '/', prefijos: [] },
	{ clave: 'pedidos', ruta: '/pedidos', prefijos: ['/pedidos', '/clientes', '/lista-de-precios'] },
	{ clave: 'recetas', ruta: '/recetas', prefijos: ['/recetas', '/decoraciones'] },
	{
		clave: 'compras',
		ruta: '/compras',
		prefijos: ['/compras', '/ingredientes', '/mercancias', '/mercado']
	},
	{ clave: 'ajustes', ruta: '/ajustes', prefijos: ['/ajustes'] }
];

export const RAICES: readonly string[] = SECCIONES.map((seccion) => seccion.ruta);

export function esRaiz(ruta: string): boolean {
	return RAICES.includes(ruta);
}

export function seccionDeRuta(ruta: string): ClaveSeccion {
	for (const seccion of SECCIONES) {
		if (seccion.prefijos.some((prefijo) => ruta.startsWith(prefijo))) return seccion.clave;
	}
	return 'inicio';
}

export function remontarAlCambiarDia(ruta: string): boolean {
	if (esRaiz(ruta)) return true;
	return /^\/pedidos\/[^/]+$/.test(ruta) && ruta !== '/pedidos/nuevo' && ruta !== '/pedidos/venta';
}
