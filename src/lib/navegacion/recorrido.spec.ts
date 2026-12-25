import { afterEach, describe, expect, it } from 'vitest';
import { anteriores, paradaDeVuelta, reiniciarRecorrido, registrarPaso } from './recorrido';

afterEach(() => {
	reiniciarRecorrido();
});

describe('recorrido', () => {
	it('desde Inicio, un pedido y Volver va a Inicio', () => {
		registrarPaso('/', '/pedidos/p1', false, 'Inicio');

		expect(paradaDeVuelta('/pedidos', 'Pedidos')).toEqual({ ruta: '/', nombre: 'Inicio' });

		registrarPaso('/pedidos/p1', '/', true);

		expect(anteriores).toEqual([]);
	});

	it('Pedidos, Clientes, cliente, pedido, y los tres Volver seguidos', () => {
		registrarPaso('/pedidos', '/clientes', false, 'Pedidos');
		registrarPaso('/clientes', '/clientes/c2', false, 'Clientes');
		registrarPaso('/clientes/c2', '/pedidos/p1', false, 'María');

		expect(paradaDeVuelta('/pedidos', 'Pedidos')).toEqual({
			ruta: '/clientes/c2',
			nombre: 'María'
		});

		registrarPaso('/pedidos/p1', '/clientes/c2', true);
		expect(paradaDeVuelta('/clientes', 'Clientes')).toEqual({
			ruta: '/clientes',
			nombre: 'Clientes'
		});

		registrarPaso('/clientes/c2', '/clientes', true);
		expect(paradaDeVuelta('/pedidos', 'Pedidos')).toEqual({
			ruta: '/pedidos',
			nombre: 'Pedidos'
		});
	});

	it('Pedido, cliente, el mismo pedido: la lista no crece', () => {
		registrarPaso('/pedidos/p1', '/clientes/c2', false, 'Pedido de María');
		expect(anteriores).toHaveLength(1);

		registrarPaso('/clientes/c2', '/pedidos/p1', false, 'María');

		expect(anteriores).toEqual([]);
	});

	it('Inicio, pedido nuevo, productos, Volver a la ficha y Volver a Inicio', () => {
		registrarPaso('/', '/pedidos/nuevo', false, 'Inicio');
		registrarPaso('/pedidos/nuevo', '/pedidos/p1/productos', false, 'Nuevo pedido');

		expect(anteriores).toEqual([{ ruta: '/', nombre: 'Inicio' }]);
		expect(paradaDeVuelta('/pedidos/p1', 'Pedido de María')).toEqual({
			ruta: '/pedidos/p1',
			nombre: 'Pedido de María'
		});

		registrarPaso('/pedidos/p1/productos', '/pedidos/p1', true);
		expect(anteriores).toEqual([{ ruta: '/', nombre: 'Inicio' }]);
		expect(paradaDeVuelta('/pedidos', 'Pedidos')).toEqual({ ruta: '/', nombre: 'Inicio' });
	});

	it('entrada directa a un ingrediente: Volver a Ingredientes y de ahí a Compras', () => {
		expect(paradaDeVuelta('/ingredientes', 'Ingredientes')).toEqual({
			ruta: '/ingredientes',
			nombre: 'Ingredientes'
		});

		registrarPaso('/ingredientes/i1', '/ingredientes', true);
		expect(anteriores).toEqual([]);
		expect(paradaDeVuelta('/compras', 'Compras')).toEqual({
			ruta: '/compras',
			nombre: 'Compras'
		});
	});

	it('compara las rutas sin la parte de consulta', () => {
		registrarPaso('/recetas/r1', '/recetas/r1/cocinar?tandas=2', false, 'Galletas');

		registrarPaso('/recetas/r1/cocinar?tandas=2', '/recetas/r1', true);

		expect(anteriores).toEqual([]);
	});
});
