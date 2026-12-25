import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { Trabajo } from '$lib/dominio/tipos';
import { BaseDeDatos } from '../db';
import { guardarAjustes } from './ajustes';
import { agregarGastoDeReceta } from './recetas';
import { anotarPrecioConImpacto } from './ingredientes';
import { agregarLineaDePedido } from './lineas-de-pedido';
import { crearPedido } from './pedidos';
import { listaDelMercado } from './mercado';
import { agregarLinea, crearReceta, listarRecetasConPrecio } from './recetas';
import { calcularResumenDeReceta, costoDeReceta } from './resumen-de-receta';

let numero = 0;
const bases: BaseDeDatos[] = [];

const trabajo: Trabajo = {
	porHoraCentavos: 6000,
	gastosDelMesCentavos: 60000,
	horasDelMes: 60
};

async function baseConReceta(
	minutosDeTrabajo?: number
): Promise<{ base: BaseDeDatos; id: string }> {
	const base = new BaseDeDatos(`prueba-resumen-trabajo-${numero++}`);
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
		...(minutosDeTrabajo !== undefined ? { minutosDeTrabajo } : {})
	});
	await agregarLinea(base, id, mantequilla, 400, 'g');
	await agregarLinea(base, id, harina, 600, 'g');
	await agregarLinea(base, id, huevos, 3, 'u');
	return { base, id };
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('resumen de receta con trabajo y gastos fijos', () => {
	it('cuenta el trabajo en la tanda, la pieza, el precio y la ganancia sin meterlo en extras', async () => {
		const { base, id } = await baseConReceta(90);
		await guardarAjustes(base, { trabajo });

		expect(await costoDeReceta(base, id)).toEqual({
			ingredientesCc: 8500000,
			gastosCc: 0,
			trabajoCc: 1050000,
			totalCc: 9550000,
			decoracionesCc: 0,
			porPiezaCc: 265278,
			costoPiezaConocidoCc: 265278,
			precioPiezaCentavos: 4000,
			gananciaPiezaCc: 134722,
			precioDocenaCentavos: 48000,
			faltaTrabajoEnAjustes: false,
			faltantes: []
		});
	});

	it('da el mismo precio en la lista que en la ficha', async () => {
		const { base, id } = await baseConReceta(90);
		await guardarAjustes(base, { trabajo });

		const [conPrecio] = await listarRecetasConPrecio(base);
		const ficha = await costoDeReceta(base, id);
		expect(conPrecio.precioPiezaCentavos).toBe(ficha.precioPiezaCentavos);
		expect(conPrecio.gananciaPiezaCc).toBe(ficha.gananciaPiezaCc);
		expect(conPrecio.precioPiezaCentavos).toBe(4000);
	});

	it('usa el precio con trabajo en un pedido nuevo', async () => {
		const { base, id } = await baseConReceta(90);
		await guardarAjustes(base, { trabajo });
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-30',
			adelantoCentavos: 0,
			notas: ''
		});

		await agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: id, cantidad: 12 });

		const [linea] = await base.lineasDePedido.toArray();
		expect(linea.precioUnitarioCentavos).toBe(4000);
		expect(linea.costoUnitarioCc).toBe(265278);
	});

	it('anuncia el precio con trabajo al cambiar el precio de un ingrediente', async () => {
		const { base } = await baseConReceta(90);
		await guardarAjustes(base, { trabajo });

		const impacto = await anotarPrecioConImpacto(base, 'harina', 55000, 1000, 1);

		expect(impacto.recetas).toEqual([
			{
				nombre: 'Galletas',
				precioAntesCentavos: 4000,
				precioDespuesCentavos: 4150,
				precioFijo: false,
				gananciaDespuesCc: 141389
			}
		]);
	});

	it('una receta sin minutos cuesta y se vende igual con y sin datos de trabajo', async () => {
		const sinDatos = await baseConReceta();
		const antes = await costoDeReceta(sinDatos.base, sinDatos.id);
		await guardarAjustes(sinDatos.base, { trabajo });
		const despues = await costoDeReceta(sinDatos.base, sinDatos.id);

		expect(despues).toEqual(antes);
		expect(antes).toMatchObject({
			ingredientesCc: 8500000,
			gastosCc: 0,
			trabajoCc: 0,
			totalCc: 8500000,
			porPiezaCc: 236111,
			precioPiezaCentavos: 3550,
			gananciaPiezaCc: 118889,
			precioDocenaCentavos: 42600,
			faltaTrabajoEnAjustes: false,
			faltantes: []
		});
	});

	it('cuenta cero y avisa cuando la receta tiene minutos pero faltan los datos', async () => {
		const { base, id } = await baseConReceta(90);

		expect(await costoDeReceta(base, id)).toMatchObject({
			trabajoCc: 0,
			totalCc: 8500000,
			precioPiezaCentavos: 3550,
			faltaTrabajoEnAjustes: true
		});
	});

	it('no deja resto en extras cuando el trabajo es chico y la receta no tiene extras', () => {
		const casos = [
			{ porHoraCentavos: 7, minutos: 1 },
			{ porHoraCentavos: 14, minutos: 60 },
			{ porHoraCentavos: 28, minutos: 60 },
			{ porHoraCentavos: 4, minutos: 1 },
			{ porHoraCentavos: 1, minutos: 4 },
			{ porHoraCentavos: 2, minutos: 17 }
		];
		for (const caso of casos) {
			const resumen = calcularResumenDeReceta({
				receta: {
					id: 'galletas',
					nombre: 'Galletas',
					piezas: 36,
					recargoPorciento: null,
					preparacion: '',
					minutosDeTrabajo: caso.minutos,
					creadoEn: 1
				},
				lineas: [],
				ingredientes: new Map(),
				gastos: [],
				decoraciones: [],
				ajustes: {
					recargoPorciento: 50,
					moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
					trabajo: {
						porHoraCentavos: caso.porHoraCentavos,
						gastosDelMesCentavos: 0,
						horasDelMes: 0
					}
				}
			});
			expect(resumen.trabajoCc, JSON.stringify(caso)).toBeGreaterThan(0);
			expect(resumen.gastosCc, JSON.stringify(caso)).toBe(0);
		}
	});

	it('suma el trabajo como gasto de tanda sin cambiar los extras del resumen', () => {
		const resumen = calcularResumenDeReceta({
			receta: {
				id: 'galletas',
				nombre: 'Galletas',
				piezas: 36,
				recargoPorciento: null,
				preparacion: '',
				minutosDeTrabajo: 90,
				creadoEn: 1
			},
			lineas: [],
			ingredientes: new Map(),
			gastos: [{ concepto: 'Pasaje', montoCentavos: 2000, cada: 'tanda' }],
			decoraciones: [],
			ajustes: {
				recargoPorciento: 50,
				moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
				trabajo
			}
		});

		expect(resumen.gastosCc).toBe(200000);
		expect(resumen.trabajoCc).toBe(1050000);
		expect(resumen.totalCc).toBe(1250000);
	});

	it('cuenta medidas de cocina con las medidas de los ajustes', async () => {
		const base = new BaseDeDatos(`prueba-medidas-${numero++}`);
		bases.push(base);
		await base.open();
		await base.ingredientes.add({
			id: 'harina',
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000,
			gramosPorTaza: 120,
			creadoEn: 1
		});
		await base.ingredientes.add({
			id: 'leche',
			nombre: 'Leche',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 20000,
			creadoEn: 2
		});
		const id = await crearReceta(base, {
			nombre: 'Pan',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, id, 'harina', 2.5, 'taza');
		await agregarLinea(base, id, 'leche', 2, 'taza');
		await guardarAjustes(base, {
			medidas: { tazaMl: 250, cucharadaMl: 15, cucharaditaMl: 5, uso: 'ambas' }
		});

		const resumen = await costoDeReceta(base, id);
		expect(resumen.ingredientesCc).toBe(2500000);
		expect(resumen.faltantes).toEqual([]);
		const [conPrecio] = await listarRecetasConPrecio(base);
		expect(conPrecio.precioPiezaCentavos).toBe(resumen.precioPiezaCentavos);
	});

	it('una receta sin unidades de cocina cuesta igual con medidas personalizadas', async () => {
		const { base, id } = await baseConReceta();
		const antes = await costoDeReceta(base, id);
		await guardarAjustes(base, {
			medidas: { tazaMl: 250, cucharadaMl: 15, cucharaditaMl: 5, uso: 'tazas' }
		});

		expect(await costoDeReceta(base, id)).toEqual(antes);
	});
});

async function baseConRecetasDentro(): Promise<{
	base: BaseDeDatos;
	mantequilla: string;
	harina: string;
	azucar: string;
}> {
	const base = new BaseDeDatos(`prueba-recetas-dentro-${numero++}`);
	bases.push(base);
	await base.open();
	await guardarAjustes(base, {
		trabajo: { porHoraCentavos: 6000, gastosDelMesCentavos: 0, horasDelMes: 0 }
	});
	const mantequilla = await base.ingredientes.add({
		id: 'mantequilla',
		nombre: 'Mantequilla',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 10000,
		creadoEn: 1
	});
	const harina = await base.ingredientes.add({
		id: 'harina',
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 5000,
		creadoEn: 2
	});
	const azucar = await base.ingredientes.add({
		id: 'azucar',
		nombre: 'Azúcar',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 1000,
		creadoEn: 3
	});
	return { base, mantequilla, harina, azucar };
}

describe('recetas usadas como ingredientes', () => {
	it('cuenta trabajo y extras de la de adentro sin aplicar su recargo ni precio fijo', async () => {
		const { base, mantequilla, harina } = await baseConRecetasDentro();
		const betun = await crearReceta(base, {
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: 100,
			preparacion: '',
			minutosDeTrabajo: 60,
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		await base.recetas.update(betun, { precioFijoCentavos: 99999 });
		await agregarLinea(base, betun, mantequilla, 1000, 'g');
		await agregarGastoDeReceta(base, betun, 'Pasaje', 2000, 'tanda');
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 10,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, pastel, betun, 300, 'g', undefined, undefined, true);
		await agregarLinea(base, pastel, harina, 500, 'g');

		const betunResumen = await costoDeReceta(base, betun);
		expect(betunResumen.totalCc).toBe(1800000);
		const pastelResumen = await costoDeReceta(base, pastel);
		expect(pastelResumen).toMatchObject({
			ingredientesCc: 700000,
			porPiezaCc: 70000,
			precioPiezaCentavos: 1050,
			faltantes: []
		});
		const [conPrecio] = (await listarRecetasConPrecio(base)).filter((r) => r.id === pastel);
		expect(conPrecio.precioPiezaCentavos).toBe(1050);
	});

	it('suma ingredientes de tres niveles', async () => {
		const { base, mantequilla, harina, azucar } = await baseConRecetasDentro();
		const relleno = await crearReceta(base, {
			nombre: 'Relleno',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 500, unidad: 'g' }
		});
		await agregarLinea(base, relleno, azucar, 100, 'g');
		const betun = await crearReceta(base, {
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		await agregarLinea(base, betun, mantequilla, 1000, 'g');
		await agregarLinea(base, betun, relleno, 250, 'g', undefined, undefined, true);
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 10,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, pastel, betun, 600, 'g', undefined, undefined, true);
		await agregarLinea(base, pastel, harina, 500, 'g');

		expect(await costoDeReceta(base, pastel)).toMatchObject({
			ingredientesCc: 752500,
			porPiezaCc: 75250,
			precioPiezaCentavos: 1150,
			faltantes: []
		});
	});

	it('deja incompleta a la receta de afuera si a la de adentro le falta algo', async () => {
		const { base, harina } = await baseConRecetasDentro();
		const betun = await crearReceta(base, {
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		await agregarLinea(base, betun, 'ingrediente-ausente', 100, 'g');
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 10,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, pastel, betun, 300, 'g', undefined, undefined, true);
		await agregarLinea(base, pastel, harina, 500, 'g');

		expect(await costoDeReceta(base, pastel)).toMatchObject({ faltantes: [betun] });
		const conPrecio = (await listarRecetasConPrecio(base)).find((r) => r.id === pastel);
		expect(conPrecio?.precioPiezaCentavos).toBeNull();
	});

	it('abren la lista, la ficha y el mercado con un ciclo escrito en la base', async () => {
		const { base, mantequilla } = await baseConRecetasDentro();
		const a = await crearReceta(base, {
			nombre: 'A',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1000, unidad: 'g' }
		});
		const b = await crearReceta(base, {
			nombre: 'B',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1000, unidad: 'g' }
		});
		await agregarLinea(base, a, mantequilla, 100, 'g');
		await base.lineasDeReceta.bulkAdd([
			{ id: 'ciclo-a', recetaId: a, ingredienteId: b, cantidad: 100, unidad: 'g', esReceta: true },
			{ id: 'ciclo-b', recetaId: b, ingredienteId: a, cantidad: 100, unidad: 'g', esReceta: true }
		]);

		expect(await listarRecetasConPrecio(base)).toHaveLength(2);
		expect((await costoDeReceta(base, a)).faltantes.length).toBeGreaterThan(0);
		expect(await listaDelMercado(base, [{ recetaId: a, tandas: 1 }])).toMatchObject({
			items: [{ ingredienteId: mantequilla, cantidad: 100 }]
		});
	});

	it('suma las decoraciones guardadas de la receta de adentro a su totalCc', async () => {
		const { base, mantequilla } = await baseConRecetasDentro();
		const cinta = await base.decoraciones.add({
			id: 'cinta',
			nombre: 'Cinta',
			precioCentavos: 200,
			creadoEn: 1
		});
		const betun = await crearReceta(base, {
			nombre: 'Betún',
			piezas: 10,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		await agregarLinea(base, betun, mantequilla, 500, 'g');
		await base.decoracionesDeReceta.add({ id: 'marca', recetaId: betun, decoracionId: cinta });
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 10,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, pastel, betun, 600, 'g', undefined, undefined, true);

		const fichaBetun = await costoDeReceta(base, betun);
		expect(fichaBetun.decoracionesCc).toBe(200000);
		expect(fichaBetun.totalCc).toBe(700000);
		const fichaPastel = await costoDeReceta(base, pastel);
		expect(fichaPastel.ingredientesCc).toBe(fichaBetun.totalCc / 2);
	});

	it('una receta de adentro sin líneas deja incompleta a la de afuera', async () => {
		const { base, harina } = await baseConRecetasDentro();
		const betun = await crearReceta(base, {
			nombre: 'Betún vacío',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		});
		const pastel = await crearReceta(base, {
			nombre: 'Pastel',
			piezas: 10,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, pastel, betun, 300, 'g', undefined, undefined, true);
		await agregarLinea(base, pastel, harina, 500, 'g');

		expect(await costoDeReceta(base, pastel)).toMatchObject({ faltantes: [betun] });
		const conPrecio = (await listarRecetasConPrecio(base)).find((receta) => receta.id === pastel);
		expect(conPrecio?.precioPiezaCentavos).toBeNull();
	});
});
