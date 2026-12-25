import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDeDatos } from '../db';
import { crearIngrediente } from './ingredientes';
import { crearPedido } from './pedidos';
import { agregarLineaDePedido, listarLineasDePedido } from './lineas-de-pedido';
import {
	actualizarReceta,
	agregarLinea,
	crearReceta,
	listarRecetasConPrecio,
	seVende
} from './recetas';
import { duplicarReceta } from './duplicar-receta';
import { opcionesDeIngredientes } from './recetas-dentro';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-solo-dentro-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

async function sembrar() {
	const base = baseNueva();
	const azucar = await crearIngrediente(base, {
		nombre: 'Azúcar',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 1800
	});
	const betun = await crearReceta(base, {
		nombre: 'Betún',
		piezas: 1,
		recargoPorciento: null,
		preparacion: '',
		rinde: { cantidad: 1200, unidad: 'g' },
		soloDentro: true
	});
	await agregarLinea(base, betun, azucar, 1000, 'g');
	return { base, azucar, betun };
}

describe('recetas que solo se usan dentro de otras', () => {
	it('seVende distingue las recetas de venta de las de adentro', async () => {
		const { base, betun } = await sembrar();
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		const recetas = await listarRecetasConPrecio(base);
		expect(seVende(recetas.find((receta) => receta.id === betun)!)).toBe(false);
		expect(seVende(recetas.find((receta) => receta.id === pastel)!)).toBe(true);
	});

	it('guarda una pieza y el costo de la tanda sin precio de venta', async () => {
		const { base, betun } = await sembrar();
		const receta = await base.recetas.get(betun);
		expect(receta).toMatchObject({ piezas: 1, soloDentro: true });
		const [conPrecio] = (await listarRecetasConPrecio(base)).filter((item) => item.id === betun);
		expect(conPrecio.costoTandaConocidoCc).toBe(180000);
	});

	it('sigue disponible al agregar un ingrediente a otra receta', async () => {
		const { base, betun } = await sembrar();
		const opciones = await opcionesDeIngredientes(base, 'otra');
		expect(opciones.find((opcion) => opcion.id === betun)?.nombre).toBe('Betún, receta');
	});

	it('marcar una receta que ya está en un pedido conserva la línea y el total', async () => {
		const { base, betun } = await sembrar();
		await actualizarReceta(base, betun, {
			nombre: 'Betún',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: betun,
			cantidad: 2,
			precioUnitarioCentavos: 3500
		});

		await actualizarReceta(base, betun, {
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' },
			soloDentro: true
		});

		const lineas = await listarLineasDePedido(base, pedido);
		expect(lineas).toHaveLength(1);
		expect(lineas[0]).toMatchObject({
			refId: betun,
			cantidad: 2,
			precioUnitarioCentavos: 3500
		});
	});

	it('editar otros datos y duplicar conservan la marca', async () => {
		const { base, betun } = await sembrar();
		await actualizarReceta(base, betun, {
			nombre: 'Betún de vainilla',
			piezas: 1,
			recargoPorciento: null,
			preparacion: 'Batir',
			rinde: { cantidad: 1200, unidad: 'g' },
			soloDentro: true
		});
		expect(await base.recetas.get(betun)).toMatchObject({
			nombre: 'Betún de vainilla',
			piezas: 1,
			soloDentro: true
		});

		const copia = await duplicarReceta(base, betun, 'Copia de betún');
		expect(await base.recetas.get(copia)).toMatchObject({ piezas: 1, soloDentro: true });
	});
});
