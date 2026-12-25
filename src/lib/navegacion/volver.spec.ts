import { afterEach, describe, expect, it, vi } from 'vitest';
import { goto } from '$app/navigation';
import { reiniciarRecorrido, registrarPaso } from './recorrido';
import { consumirMarcaVolver } from './transicion';
import { irAtras } from './volver';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

afterEach(() => {
	reiniciarRecorrido();
	consumirMarcaVolver();
	vi.clearAllMocks();
});

describe('volver', () => {
	it('marca la navegación como volver y navega a la parada anterior', async () => {
		registrarPaso('/', '/pedidos/p1', false, 'Inicio');

		await irAtras('/pedidos', 'Pedidos');

		expect(consumirMarcaVolver()).toBe(true);
		expect(goto).toHaveBeenCalledExactlyOnceWith('/');
	});

	it('con destino a una ficha navega a esa ficha', async () => {
		registrarPaso('/', '/pedidos/p1/productos', false, 'Inicio');

		await irAtras('/pedidos/p1', 'Pedido de María');

		expect(goto).toHaveBeenCalledExactlyOnceWith('/pedidos/p1');
	});

	it('devuelve la promesa de goto', async () => {
		const promesa = Promise.resolve();
		vi.mocked(goto).mockReturnValueOnce(promesa);

		expect(irAtras('/pedidos', 'Pedidos')).toBe(promesa);
	});
});
