import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDeDatos } from '../db';
import { duplicarReceta } from './duplicar-receta';
import { anotarPrecioConImpacto } from './ingredientes';
import { agregarLineaDePedido } from './lineas-de-pedido';
import { guardarPrecioDeMercancia, guardarPrecioDeReceta } from './precio-de-venta';
import { crearPedido } from './pedidos';
import {
	actualizarReceta,
	agregarLinea,
	crearReceta,
	listarRecetasConPrecio,
	obtenerReceta
} from './recetas';
import { costoDeReceta } from './resumen-de-receta';
import {
	actualizarMercancia,
	crearMercancia,
	listarMercanciasConCosto,
	registrarCompra
} from './mercancias';
import { M } from '$lib/mensajes/ui';

const moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };
let numero = 0;
const bases: BaseDeDatos[] = [];

async function baseConReceta(): Promise<{ base: BaseDeDatos; id: string }> {
	const base = new BaseDeDatos(`prueba-precio-venta-${numero++}`);
	bases.push(base);
	await base.open();
	const mantequilla = await base.ingredientes.add({
		id: 'mantequilla',
		nombre: 'Mantequilla',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 100000,
		creadoEn: 1
	});
	const harina = await base.ingredientes.add({
		id: 'harina',
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 50000,
		creadoEn: 2
	});
	const huevos = await base.ingredientes.add({
		id: 'huevos',
		nombre: 'Huevos',
		familia: 'conteo',
		cantidadBase: 12,
		precioCentavos: 60000,
		creadoEn: 3
	});
	const id = await crearReceta(base, {
		nombre: 'Galletas',
		piezas: 36,
		recargoPorciento: null,
		preparacion: '',
		minutosDeTrabajo: 90
	});
	await agregarLinea(base, id, mantequilla, 400, 'g');
	await agregarLinea(base, id, harina, 600, 'g');
	await agregarLinea(base, id, huevos, 3, 'u');
	return { base, id };
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('precio de venta elegido', () => {
	it('guarda el precio fijo, conserva el recargo propio y lo recupera al volver', async () => {
		const { base, id } = await baseConReceta();
		await guardarPrecioDeReceta(base, id, { recargoPorciento: 60, precioFijoCentavos: 3500 });

		expect(await base.recetas.get(id)).toMatchObject({
			recargoPorciento: 60,
			precioFijoCentavos: 3500,
			minutosDeTrabajo: 90
		});
		expect(await costoDeReceta(base, id)).toMatchObject({
			porPiezaCc: 236111,
			precioPiezaCentavos: 3500,
			gananciaPiezaCc: 113889
		});
		expect(M.comun.ganancia('$11.39', 33)).toBe('Ganas $11.39, el 33 por ciento del precio.');

		await guardarPrecioDeReceta(base, id, { recargoPorciento: 60, precioFijoCentavos: null });

		const receta = await base.recetas.get(id);
		expect(receta?.recargoPorciento).toBe(60);
		expect(receta).not.toHaveProperty('precioFijoCentavos');
		expect((await costoDeReceta(base, id)).precioPiezaCentavos).toBe(3800);
	});

	it('el precio fijo no se mueve cuando sube el costo y dice cuánto deja o pierde', async () => {
		const { base, id } = await baseConReceta();
		await guardarPrecioDeReceta(base, id, { recargoPorciento: null, precioFijoCentavos: 3500 });
		expect((await costoDeReceta(base, id)).precioPiezaCentavos).toBe(3500);

		await anotarPrecioConImpacto(base, 'harina', 55000, 1000, 1);

		const resumen = await costoDeReceta(base, id);
		expect(resumen.precioPiezaCentavos).toBe(3500);
		expect(resumen.gananciaPiezaCc).toBe(105556);
		const [conPrecio] = await listarRecetasConPrecio(base);
		expect(conPrecio.precioPiezaCentavos).toBe(3500);
		expect(conPrecio.gananciaPiezaCc).toBe(105556);
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: id, cantidad: 1 });
		const [linea] = await base.lineasDePedido.toArray();
		expect(linea.precioUnitarioCentavos).toBe(3500);

		await guardarPrecioDeReceta(base, id, { recargoPorciento: null, precioFijoCentavos: 2000 });
		expect((await costoDeReceta(base, id)).gananciaPiezaCc).toBe(-44444);
		expect(M.comun.perdida('$4.44')).toBe('Pierdes $4.44 en cada venta.');
	});

	it('editar los datos no borra el precio fijo, el recargo propio ni los minutos, y borra los minutos vacíos', async () => {
		const { base, id } = await baseConReceta();
		await guardarPrecioDeReceta(base, id, { recargoPorciento: 60, precioFijoCentavos: 3500 });

		await actualizarReceta(base, id, {
			nombre: 'Galletas de mantequilla',
			piezas: 36,
			preparacion: 'Hornear',
			minutosDeTrabajo: 45
		});
		expect(await obtenerReceta(base, id)).toMatchObject({
			nombre: 'Galletas de mantequilla',
			recargoPorciento: 60,
			precioFijoCentavos: 3500,
			minutosDeTrabajo: 45
		});

		await actualizarReceta(base, id, {
			nombre: 'Galletas de mantequilla',
			piezas: 36,
			preparacion: 'Hornear'
		});
		const receta = await obtenerReceta(base, id);
		expect(receta).toMatchObject({ recargoPorciento: 60, precioFijoCentavos: 3500 });
		expect(receta).not.toHaveProperty('minutosDeTrabajo');
	});

	it('anotar el precio de un ingrediente dice cuánto deja o pierde cada receta con precio fijo', async () => {
		const { base, id } = await baseConReceta();
		await guardarPrecioDeReceta(base, id, { recargoPorciento: null, precioFijoCentavos: 3500 });

		const sube = await anotarPrecioConImpacto(base, 'harina', 55000, 1000, 1);
		expect(sube.recetas).toEqual([
			{
				nombre: 'Galletas',
				precioAntesCentavos: 3500,
				precioDespuesCentavos: 3500,
				precioFijo: true,
				gananciaDespuesCc: 105556
			}
		]);
		expect(M.ingredientes.avisoPrecio(sube, moneda)).toContain(
			'Galletas sigue a $35.00 y ahora deja $10.56 por pieza.'
		);

		await guardarPrecioDeReceta(base, id, { recargoPorciento: null, precioFijoCentavos: 2000 });
		const pierde = await anotarPrecioConImpacto(base, 'harina', 56000, 1000, 2);
		expect(M.ingredientes.avisoPrecio(pierde, moneda)).toContain(
			'Galletas se vende a $20.00 y pierde $4.61 por pieza.'
		);
	});

	it('duplicar una receta copia su precio fijo', async () => {
		const { base, id } = await baseConReceta();
		await guardarPrecioDeReceta(base, id, { recargoPorciento: null, precioFijoCentavos: 3500 });

		const copia = await duplicarReceta(base, id, 'Galletas (copia)');
		expect(await base.recetas.get(copia)).toMatchObject({ precioFijoCentavos: 3500 });
	});

	it('una mercancía sin compras con precio fijo sale en la lista y se agrega a un pedido sin costo', async () => {
		const base = new BaseDeDatos(`prueba-precio-mercancia-${numero++}`);
		bases.push(base);
		await base.open();
		const id = await crearMercancia(base, 'Plato', 60);
		await guardarPrecioDeMercancia(base, id, { recargoPorciento: 60, precioFijoCentavos: 3500 });

		const [item] = await listarMercanciasConCosto(base);
		expect(item).toMatchObject({
			precioVentaCentavos: 3500,
			costoUnitarioCc: null,
			gananciaCc: null
		});
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, pedido, { tipo: 'mercancia', refId: id, cantidad: 2 });
		const [linea] = await base.lineasDePedido.toArray();
		expect(linea.precioUnitarioCentavos).toBe(3500);
		expect(linea.costoUnitarioCc).toBeNull();

		await actualizarMercancia(base, id, { nombre: 'Plato hondo' });
		expect(await base.mercancias.get(id)).toMatchObject({
			nombre: 'Plato hondo',
			recargoPorciento: 60,
			precioFijoCentavos: 3500
		});

		await guardarPrecioDeMercancia(base, id, { recargoPorciento: 60, precioFijoCentavos: null });
		const vuelto = await base.mercancias.get(id);
		expect(vuelto?.recargoPorciento).toBe(60);
		expect(vuelto).not.toHaveProperty('precioFijoCentavos');
	});

	it('el precio fijo de una mercancía con compra no cambia al registrar otra compra', async () => {
		const base = new BaseDeDatos(`prueba-precio-mercancia-compra-${numero++}`);
		bases.push(base);
		await base.open();
		const id = await crearMercancia(base, 'Tazas', null);
		await registrarCompra(base, id, 10, 1500, [{ concepto: 'Pasaje', montoCentavos: 2000 }]);
		await guardarPrecioDeMercancia(base, id, { recargoPorciento: null, precioFijoCentavos: 3500 });
		// Dos compras del mismo milisegundo empatan y cualquiera sale como la última.
		await base.compras.toCollection().modify({ fecha: 1 });

		await registrarCompra(base, id, 10, 1800, [{ concepto: 'Pasaje', montoCentavos: 2000 }]);
		const [item] = await listarMercanciasConCosto(base);
		expect(item.precioVentaCentavos).toBe(3500);
		expect(item.gananciaCc).toBe(150000);
	});
});
