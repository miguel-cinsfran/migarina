import { describe, expect, it } from 'vitest';
import { RAICES, esRaiz, remontarAlCambiarDia, seccionDeRuta } from './secciones';

describe('secciones', () => {
	it('lista las cinco raíces en el orden de la barra', () => {
		expect(RAICES).toEqual(['/', '/pedidos', '/recetas', '/compras', '/ajustes']);
	});

	it('reconoce las cinco raíces y no una pantalla interna', () => {
		expect(esRaiz('/')).toBe(true);
		expect(esRaiz('/pedidos')).toBe(true);
		expect(esRaiz('/recetas')).toBe(true);
		expect(esRaiz('/compras')).toBe(true);
		expect(esRaiz('/ajustes')).toBe(true);
		expect(esRaiz('/recetas/r1')).toBe(false);
	});

	it('asigna cada ruta interna a su sección', () => {
		expect(seccionDeRuta('/recetas/r1/extras')).toBe('recetas');
		expect(seccionDeRuta('/ingredientes/nuevo')).toBe('compras');
		expect(seccionDeRuta('/ingredientes/i1')).toBe('compras');
		expect(seccionDeRuta('/mercancias/m1')).toBe('compras');
		expect(seccionDeRuta('/mercado')).toBe('compras');
		expect(seccionDeRuta('/clientes')).toBe('pedidos');
		expect(seccionDeRuta('/lista-de-precios')).toBe('pedidos');
		expect(seccionDeRuta('/pedidos/p1/productos')).toBe('pedidos');
		expect(seccionDeRuta('/ajustes/aspecto')).toBe('ajustes');
	});

	it('asigna las pantallas de decoraciones a recetas', () => {
		expect(seccionDeRuta('/decoraciones')).toBe('recetas');
		expect(seccionDeRuta('/decoraciones/d1')).toBe('recetas');
		expect(seccionDeRuta('/decoraciones/nueva')).toBe('recetas');
	});

	it('da inicio a las rutas sin prefijo conocido', () => {
		expect(seccionDeRuta('/')).toBe('inicio');
		expect(seccionDeRuta('/otra')).toBe('inicio');
	});

	it('remonta al cambiar el día las raíces, las listas de pedidos y la ficha', () => {
		for (const ruta of [
			'/',
			'/pedidos',
			'/recetas',
			'/compras',
			'/ajustes',
			'/pedidos/pendientes',
			'/pedidos/por-cobrar',
			'/pedidos/entregados',
			'/pedidos/p1'
		])
			expect(remontarAlCambiarDia(ruta), ruta).toBe(true);
	});

	it('no remonta pantallas con formulario ni otras internas', () => {
		for (const ruta of [
			'/pedidos/nuevo',
			'/pedidos/venta',
			'/pedidos/p1/editar',
			'/pedidos/p1/productos',
			'/recetas/r1',
			'/ajustes/precios'
		])
			expect(remontarAlCambiarDia(ruta), ruta).toBe(false);
	});
});
