import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDeDatos } from '../db';
import { crearIngrediente } from './ingredientes';
import { agregarLineaDePedido, FaltaPrecio, listarLineasDePedido } from './lineas-de-pedido';
import { crearPedido } from './pedidos';
import { guardarPrecioDeReceta } from './precio-de-venta';
import { agregarLinea, cambiarLinea, crearReceta, listarRecetasConPrecio } from './recetas';
import { costoDeReceta } from './resumen-de-receta';

let numero = 0;
const bases: BaseDeDatos[] = [];

async function baseConPastel() {
	const base = new BaseDeDatos(`prueba-costo-incompleto-${numero++}`);
	bases.push(base);
	await base.open();
	const azucar = await crearIngrediente(base, {
		nombre: 'Azúcar',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000
	});
	const harina = await crearIngrediente(base, {
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 20000
	});
	const id = await crearReceta(base, {
		nombre: 'Pastel',
		piezas: 10,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(base, id, azucar, 200, 'g');
	const lineaHarina = await agregarLinea(base, id, harina, 2, 'taza');
	return { base, id, azucar, harina, lineaHarina };
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('receta con un ingrediente sin costo', () => {
	it('con recargo no da precio ni ganancia, y sí conserva la suma de lo que hay', async () => {
		const { base, id, harina } = await baseConPastel();
		const resumen = await costoDeReceta(base, id);

		expect(resumen.faltantes).toEqual([harina]);
		expect(resumen.porPiezaCc).toBeGreaterThan(0);
		expect(resumen.costoPiezaConocidoCc).toBeNull();
		expect(resumen.precioPiezaCentavos).toBeNull();
		expect(resumen.gananciaPiezaCc).toBeNull();
		expect(resumen.precioDocenaCentavos).toBeNull();

		const [conPrecio] = await listarRecetasConPrecio(base);
		expect(conPrecio.precioPiezaCentavos).toBeNull();
		expect(conPrecio.gananciaPiezaCc).toBeNull();
	});

	it('con precio fijo de 40.00 dice el precio y no dice ganancia', async () => {
		const { base, id } = await baseConPastel();
		await guardarPrecioDeReceta(base, id, { recargoPorciento: null, precioFijoCentavos: 4000 });

		const resumen = await costoDeReceta(base, id);
		expect(resumen.precioPiezaCentavos).toBe(4000);
		expect(resumen.gananciaPiezaCc).toBeNull();
		expect(resumen.costoPiezaConocidoCc).toBeNull();

		const [conPrecio] = await listarRecetasConPrecio(base);
		expect(conPrecio.precioPiezaCentavos).toBe(4000);
		expect(conPrecio.gananciaPiezaCc).toBeNull();
	});

	it('agregarla a un pedido con precio fijo guarda el costo desconocido, y con recargo pide el precio', async () => {
		const { base, id } = await baseConPastel();
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-30',
			adelantoCentavos: 0,
			notas: ''
		});

		await expect(
			agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: id, cantidad: 2 })
		).rejects.toBeInstanceOf(FaltaPrecio);

		await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: id,
			cantidad: 2,
			precioUnitarioCentavos: 4000
		});
		const [linea] = await listarLineasDePedido(base, pedido);
		expect(linea.precioUnitarioCentavos).toBe(4000);
		expect(linea.costoUnitarioCc).toBeNull();

		await guardarPrecioDeReceta(base, id, { recargoPorciento: null, precioFijoCentavos: 4000 });
		const otroPedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-31',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, otroPedido, { tipo: 'receta', refId: id, cantidad: 1 });
		const [conFijo] = await listarLineasDePedido(base, otroPedido);
		expect(conFijo.precioUnitarioCentavos).toBe(4000);
		expect(conFijo.costoUnitarioCc).toBeNull();
	});

	it('al anotar cuánto pesa la taza vuelven el precio y la ganancia', async () => {
		const { base, id, lineaHarina } = await baseConPastel();
		await cambiarLinea(base, lineaHarina, 2, 'taza', 120);

		const resumen = await costoDeReceta(base, id);
		expect(resumen.faltantes).toEqual([]);
		expect(resumen.costoPiezaConocidoCc).toBe(resumen.porPiezaCc);
		expect(resumen.precioPiezaCentavos).not.toBeNull();
		expect(resumen.gananciaPiezaCc).toBeGreaterThan(0);
		const [conPrecio] = await listarRecetasConPrecio(base);
		expect(conPrecio.precioPiezaCentavos).toBe(resumen.precioPiezaCentavos);
		expect(conPrecio.gananciaPiezaCc).toBe(resumen.gananciaPiezaCc);
	});
});
