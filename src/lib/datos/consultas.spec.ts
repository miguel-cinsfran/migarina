import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDeDatos } from './db';
import {
	actualizarCliente,
	actualizarDecoracion,
	actualizarMercancia,
	actualizarPedido,
	actualizarReceta,
	agregarGastoDeReceta,
	agregarLinea,
	agregarLineaDePedido,
	anotarPrecio,
	anotarPrecioConImpacto,
	calcularResumenDeReceta,
	costoDeReceta,
	crearCliente,
	crearDecoracion,
	crearIngrediente,
	crearMercancia,
	crearPedido,
	crearReceta,
	eliminarCliente,
	eliminarCompra,
	eliminarDecoracion,
	eliminarGastoDeReceta,
	eliminarIngrediente,
	eliminarLinea,
	eliminarMercancia,
	eliminarPedido,
	eliminarReceta,
	guardarAjustes,
	guardarPrecioDeMercancia,
	guardarPrecioDeReceta,
	hayDatosCargados,
	historialDePrecios,
	listarClientes,
	listarComprasDeMercancia,
	listarDecoraciones,
	listarDecoracionesDeReceta,
	listarGastosDeReceta,
	listarIngredientes,
	listarLineasDePedido,
	listarMercanciasConCosto,
	listarLineas,
	listarPedidos,
	listarPedidosDeCliente,
	listarRecetas,
	listarRecetasConPrecio,
	listaDelMercado,
	marcarDecoracionDeReceta,
	marcarEntregado,
	obtenerDecoracion,
	obtenerMercancia,
	obtenerPedido,
	obtenerReceta,
	obtenerAjustes,
	recetasQueUsan,
	recetasQueUsanDecoracion,
	registrarCompra,
	renombrarIngrediente,
	tandasDePedidosPendientes
} from './consultas';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-consultas-${numero++}`);
	bases.push(base);
	return base;
}

async function ingrediente(base: BaseDeDatos, datos: Parameters<typeof crearIngrediente>[1]) {
	return crearIngrediente(base, datos);
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('consultas de datos', () => {
	it('revierte la compra y sus gastos si la mercancía no existe', async () => {
		const base = baseNueva();
		await expect(
			registrarCompra(base, 'no-existe', 10, 1500, [{ concepto: 'Pasaje', montoCentavos: 2000 }])
		).rejects.toBeInstanceOf(Error);
		expect(await base.compras.count()).toBe(0);
		expect(await base.gastosDeCompra.count()).toBe(0);
	});

	it('calcula la mercancía con los gastos repartidos entre sus unidades', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Plato', null);
		await registrarCompra(base, id, 10, 1500, [{ concepto: 'Pasaje', montoCentavos: 2000 }], 10);
		expect(await listarMercanciasConCosto(base)).toMatchObject([
			{
				nombre: 'Plato',
				cantidad: 10,
				precioUnitarioCentavos: 1500,
				gastosCentavos: 2000,
				costoUnitarioCc: 170000,
				precioVentaCentavos: 2550,
				gananciaCc: 85000
			}
		]);
	});

	it('usa la compra más reciente', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Plato', null);
		await registrarCompra(base, id, 10, 1500, [], 10);
		await registrarCompra(base, id, 2, 3000, [], 20);
		expect((await listarMercanciasConCosto(base))[0].cantidad).toBe(2);
	});

	it('devuelve costos nulos para una mercancía sin compras', async () => {
		const base = baseNueva();
		await crearMercancia(base, 'Plato', null);
		expect(await listarMercanciasConCosto(base)).toMatchObject([
			{
				cantidad: null,
				precioUnitarioCentavos: null,
				costoUnitarioCc: null,
				precioVentaCentavos: null,
				gananciaCc: null
			}
		]);
	});
	it('devuelve los ajustes por defecto', async () => {
		const base = baseNueva();
		expect(await obtenerAjustes(base)).toEqual({
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 50,
			sonidos: true,
			recordatorios: { entregas: false, cobros: false, respaldo: false },
			medidas: { tazaMl: 240, cucharadaMl: 15, cucharaditaMl: 5, uso: 'ambas' }
		});
	});

	it('informa que una base nueva no tiene datos cargados', async () => {
		expect(await hayDatosCargados(baseNueva())).toBe(false);
	});

	it('informa que hay datos cuando existe un ingrediente', async () => {
		const base = baseNueva();
		await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		expect(await hayDatosCargados(base)).toBe(true);
	});

	// Sin estas dos, `hayDatosCargados` puede mirar solo los ingredientes y la
	// bateria sigue en verde: se podria cambiar la moneda con recetas o
	// mercancias cargadas, que es justo lo que la regla existe para impedir.
	it('informa que hay datos cuando solo existe una receta', async () => {
		const base = baseNueva();
		await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		expect(await hayDatosCargados(base)).toBe(true);
	});

	it('informa que hay datos cuando solo existe una mercancia', async () => {
		const base = baseNueva();
		await base.mercancias.add({
			id: 'plato',
			nombre: 'Plato',
			recargoPorciento: null,
			creadoEn: 1
		});
		expect(await hayDatosCargados(base)).toBe(true);
	});

	// Una base creada antes de que existiera el campo: ausente se lee como
	// encendido, para que actualizar la aplicacion no apague los sonidos.
	it('lee los sonidos como encendidos si el campo no esta', async () => {
		const base = baseNueva();
		await base.ajustes.update(1, { sonidos: undefined });
		expect((await obtenerAjustes(base)).sonidos).toBe(true);
	});

	// Una base creada antes de que existiera el campo: los tres avisos nacen
	// apagados, sin encender ninguno sin que nadie lo pida.
	it('lee los recordatorios apagados si el campo no esta', async () => {
		const base = baseNueva();
		await base.ajustes.update(1, { recordatorios: undefined });
		expect((await obtenerAjustes(base)).recordatorios).toEqual({
			entregas: false,
			cobros: false,
			respaldo: false
		});
	});

	it('guarda solo los ajustes recibidos', async () => {
		const base = baseNueva();
		await guardarAjustes(base, { recargoPorciento: 60 });
		expect(await obtenerAjustes(base)).toEqual({
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 60,
			sonidos: true,
			recordatorios: { entregas: false, cobros: false, respaldo: false },
			medidas: { tazaMl: 240, cucharadaMl: 15, cucharaditaMl: 5, uso: 'ambas' }
		});
	});

	it('anotarPrecio actualiza el ingrediente y agrega su historial', async () => {
		const base = baseNueva();
		const id = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000,
			creadoEn: 1
		});

		await anotarPrecio(base, id, 55000, 1200, 20);

		expect(await base.ingredientes.get(id)).toMatchObject({
			precioCentavos: 55000,
			cantidadBase: 1200
		});
		expect((await historialDePrecios(base, id))[0]).toMatchObject({
			ingredienteId: id,
			precioCentavos: 55000,
			cantidadBase: 1200,
			fecha: 20
		});
	});

	it('revierte todo si anotarPrecio recibe un ingrediente inexistente', async () => {
		const base = baseNueva();
		await expect(anotarPrecio(base, 'no-existe', 55000, 1000, 20)).rejects.toBeInstanceOf(Error);
		expect(await base.cambiosDePrecio.count()).toBe(0);
	});

	it('el historial arranca con el precio de alta', async () => {
		const base = baseNueva();
		const id = await ingrediente(base, {
			nombre: 'Leche',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 2500,
			creadoEn: 7
		});
		expect(await historialDePrecios(base, id)).toMatchObject([
			{ ingredienteId: id, precioCentavos: 2500, cantidadBase: 1000, fecha: 7 }
		]);
		await anotarPrecio(base, id, 2800, 1000, 9);
		expect((await historialDePrecios(base, id)).map((cambio) => cambio.precioCentavos)).toEqual([
			2800, 2500
		]);
	});

	it('ordena el historial del precio más nuevo al más viejo', async () => {
		const base = baseNueva();
		const id = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000,
			creadoEn: 5
		});
		await anotarPrecio(base, id, 51000, 1000, 10);
		await anotarPrecio(base, id, 52000, 1000, 30);
		await anotarPrecio(base, id, 53000, 1000, 20);

		expect((await historialDePrecios(base, id)).map((cambio) => cambio.fecha)).toEqual([
			30, 20, 10, 5
		]);
	});

	it('lista los ingredientes por nombre', async () => {
		const base = baseNueva();
		await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		await ingrediente(base, {
			nombre: 'Arroz',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 70000
		});

		expect((await listarIngredientes(base)).map(({ nombre }) => nombre)).toEqual([
			'Arroz',
			'Harina'
		]);
	});

	it('lista las recetas por nombre', async () => {
		const base = baseNueva();
		await crearReceta(base, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		await crearReceta(base, {
			nombre: 'Alfajores',
			piezas: 12,
			recargoPorciento: 80,
			preparacion: ''
		});
		await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});

		expect((await listarRecetas(base)).map(({ nombre }) => nombre)).toEqual([
			'Alfajores',
			'Galletas',
			'Tarta'
		]);
	});

	it('obtiene una receta por su identificador', async () => {
		const base = baseNueva();
		const recetaId = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});

		expect(await obtenerReceta(base, recetaId)).toMatchObject({ id: recetaId, nombre: 'Galletas' });
		expect(await obtenerReceta(base, 'no-existe')).toBeUndefined();
	});

	it('lista las líneas con el nombre de su ingrediente', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const lineaId = await agregarLinea(base, receta, harina, 600, 'g');

		expect(await listarLineas(base, receta)).toEqual([
			{
				id: lineaId,
				ingredienteId: harina,
				nombre: 'Harina',
				familia: 'peso',
				cantidad: 600,
				unidad: 'g'
			}
		]);
	});

	it('conserva el nombre vacío de una línea huérfana', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const lineaId = await agregarLinea(base, receta, harina, 600, 'g');
		await base.ingredientes.delete(harina);

		expect(await listarLineas(base, receta)).toEqual([
			{
				id: lineaId,
				ingredienteId: harina,
				nombre: '',
				familia: 'peso',
				cantidad: 600,
				unidad: 'g'
			}
		]);
	});

	it('elimina una línea y el costo baja en consecuencia', async () => {
		const base = baseNueva();
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, mantequilla, 400, 'g');
		await agregarLinea(base, receta, harina, 600, 'g');
		const lineaHuevos = await agregarLinea(base, receta, huevos, 3, 'u');

		expect((await costoDeReceta(base, receta)).totalCc).toBe(8500000);
		await eliminarLinea(base, lineaHuevos);
		expect((await costoDeReceta(base, receta)).totalCc).toBe(7000000);
	});

	it('calcula el costo de una receta de galletas', async () => {
		const base = baseNueva();
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, mantequilla, 400, 'g');
		await agregarLinea(base, receta, harina, 600, 'g');
		await agregarLinea(base, receta, huevos, 3, 'u');

		expect(await costoDeReceta(base, receta)).toEqual({
			ingredientesCc: 8500000,
			gastosCc: 0,
			totalCc: 8500000,
			decoracionesCc: 0,
			trabajoCc: 0,
			faltaTrabajoEnAjustes: false,
			porPiezaCc: 236111,
			costoPiezaConocidoCc: 236111,
			precioPiezaCentavos: 3550,
			gananciaPiezaCc: 118889,
			precioDocenaCentavos: 42600,
			faltantes: []
		});
	});

	it('lista las recetas con precio y ganancia por pieza en el mismo orden que listarRecetas', async () => {
		const base = baseNueva();
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, mantequilla, 400, 'g');
		await agregarLinea(base, galletas, harina, 600, 'g');
		await agregarLinea(base, galletas, huevos, 3, 'u');
		await crearReceta(base, {
			nombre: 'Brownies',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});

		const resumen = await costoDeReceta(base, galletas);
		const conPrecio = await listarRecetasConPrecio(base);
		const sinPrecio = await listarRecetas(base);

		expect(conPrecio.map(({ id }) => id)).toEqual(sinPrecio.map(({ id }) => id));
		expect(conPrecio.map(({ preparacion }) => preparacion)).toEqual(
			sinPrecio.map(({ preparacion }) => preparacion)
		);
		expect(conPrecio).toEqual([
			{
				...sinPrecio[0],
				precioPiezaCentavos: null,
				gananciaPiezaCc: null
			},
			{
				...sinPrecio[1],
				precioPiezaCentavos: resumen.precioPiezaCentavos,
				gananciaPiezaCc: resumen.gananciaPiezaCc
			}
		]);
		expect(conPrecio[1].precioPiezaCentavos).toBe(3550);
		expect(conPrecio[1].gananciaPiezaCc).toBe(118889);
	});

	it('no da precio a una receta con un ingrediente faltante', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas incompletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, harina, 600, 'g');
		await agregarLinea(base, receta, 'ingrediente-ausente', 400, 'g');

		expect((await costoDeReceta(base, receta)).precioPiezaCentavos).toBeNull();
		const [conPrecio] = await listarRecetasConPrecio(base);
		expect(conPrecio.precioPiezaCentavos).toBeNull();
		expect(conPrecio.gananciaPiezaCc).toBeNull();
	});

	it('calcula el mismo resumen sin base que costoDeReceta con la base', async () => {
		const base = baseNueva();
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, mantequilla, 400, 'g');
		await agregarLinea(base, receta, harina, 600, 'g');
		await agregarLinea(base, receta, huevos, 3, 'u');

		expect(
			calcularResumenDeReceta({
				receta: {
					id: receta,
					nombre: 'Galletas',
					piezas: 36,
					recargoPorciento: null,
					preparacion: '',
					creadoEn: 0
				},
				lineas: [
					{ ingredienteId: mantequilla, cantidad: 400, unidad: 'g' },
					{ ingredienteId: harina, cantidad: 600, unidad: 'g' },
					{ ingredienteId: huevos, cantidad: 3, unidad: 'u' }
				],
				ingredientes: new Map([
					[
						mantequilla,
						{
							id: mantequilla,
							nombre: 'Mantequilla',
							familia: 'peso',
							cantidadBase: 1000,
							precioCentavos: 100000
						}
					],
					[
						harina,
						{
							id: harina,
							nombre: 'Harina',
							familia: 'peso',
							cantidadBase: 1000,
							precioCentavos: 50000
						}
					],
					[
						huevos,
						{
							id: huevos,
							nombre: 'Huevos',
							familia: 'conteo',
							cantidadBase: 12,
							precioCentavos: 60000
						}
					]
				]),
				gastos: [],
				decoraciones: [],
				ajustes: {
					recargoPorciento: 50,
					moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 }
				}
			})
		).toEqual(await costoDeReceta(base, receta));
	});

	it('suma los gastos de la tanda y los reparte entre las piezas', async () => {
		const base = baseNueva();
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, mantequilla, 400, 'g');
		await agregarLinea(base, receta, harina, 600, 'g');
		await agregarLinea(base, receta, huevos, 3, 'u');
		await agregarGastoDeReceta(base, receta, 'Pasaje', 2000);
		await agregarGastoDeReceta(base, receta, 'Gas', 3000);

		expect(await costoDeReceta(base, receta)).toEqual({
			ingredientesCc: 8500000,
			gastosCc: 500000,
			totalCc: 9000000,
			decoracionesCc: 0,
			trabajoCc: 0,
			faltaTrabajoEnAjustes: false,
			porPiezaCc: 250000,
			costoPiezaConocidoCc: 250000,
			precioPiezaCentavos: 3750,
			gananciaPiezaCc: 125000,
			precioDocenaCentavos: 45000,
			faltantes: []
		});
	});

	it('reparte el gas por tanda y la bolsita por pieza', async () => {
		const base = baseNueva();
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, mantequilla, 400, 'g');
		await agregarLinea(base, receta, harina, 600, 'g');
		await agregarLinea(base, receta, huevos, 3, 'u');
		await agregarGastoDeReceta(base, receta, 'Gas', 2000, 'tanda');
		await agregarGastoDeReceta(base, receta, 'Bolsita', 300, 'pieza');

		expect(await costoDeReceta(base, receta)).toEqual({
			ingredientesCc: 8500000,
			gastosCc: 1280000,
			totalCc: 9780000,
			decoracionesCc: 0,
			trabajoCc: 0,
			faltaTrabajoEnAjustes: false,
			porPiezaCc: 271667,
			costoPiezaConocidoCc: 271667,
			precioPiezaCentavos: 4100,
			gananciaPiezaCc: 138333,
			precioDocenaCentavos: 49200,
			faltantes: []
		});
	});

	it('al quitar un gasto de la tanda el total vuelve a bajar', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, harina, 600, 'g');
		const pasaje = await agregarGastoDeReceta(base, receta, 'Pasaje', 2000);
		await agregarGastoDeReceta(base, receta, 'Gas', 3000);

		expect((await costoDeReceta(base, receta)).totalCc).toBe(3500000);
		await eliminarGastoDeReceta(base, pasaje);
		expect(await costoDeReceta(base, receta)).toMatchObject({
			ingredientesCc: 3000000,
			gastosCc: 300000,
			totalCc: 3300000
		});
	});

	// Sin esta, se puede ignorar el recargo propio de la receta y usar siempre
	// el general, y la bateria entera sigue en verde.
	it('usa el recargo propio de la receta antes que el general', async () => {
		const base = baseNueva();
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas caras',
			piezas: 36,
			recargoPorciento: 100,
			preparacion: ''
		});
		await agregarLinea(base, receta, mantequilla, 400, 'g');
		await agregarLinea(base, receta, harina, 600, 'g');
		await agregarLinea(base, receta, huevos, 3, 'u');

		const resumen = await costoDeReceta(base, receta);
		expect(resumen.precioPiezaCentavos).toBe(4750);
		expect(resumen.gananciaPiezaCc).toBe(238889);
	});

	it('recalcula la receta después de anotar un precio nuevo', async () => {
		const base = baseNueva();
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, mantequilla, 400, 'g');
		await agregarLinea(base, receta, harina, 600, 'g');
		await agregarLinea(base, receta, huevos, 3, 'u');

		await anotarPrecio(base, harina, 55000, 1000, 40);

		expect(await costoDeReceta(base, receta)).toMatchObject({
			totalCc: 8800000,
			porPiezaCc: 244444
		});
	});

	it('devuelve null para los valores por pieza si no hay rendimiento', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const receta = await crearReceta(base, {
			nombre: 'Prueba',
			piezas: 0,
			recargoPorciento: 25,
			preparacion: ''
		});
		await agregarLinea(base, receta, harina, 600, 'g');

		expect(await costoDeReceta(base, receta)).toEqual({
			ingredientesCc: 3000000,
			gastosCc: 0,
			totalCc: 3000000,
			decoracionesCc: 0,
			trabajoCc: 0,
			faltaTrabajoEnAjustes: false,
			porPiezaCc: null,
			costoPiezaConocidoCc: null,
			precioPiezaCentavos: null,
			gananciaPiezaCc: null,
			precioDocenaCentavos: null,
			faltantes: []
		});
	});

	it('informa una línea cuyo ingrediente fue borrado', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const receta = await crearReceta(base, {
			nombre: 'Prueba',
			piezas: 10,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, receta, harina, 600, 'g');
		await base.ingredientes.delete(harina);

		expect(await costoDeReceta(base, receta)).toMatchObject({ totalCc: 0, faltantes: [harina] });
	});

	it('actualiza el nombre y las piezas y conserva el recargo propio y la fecha de alta', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: 80,
			preparacion: ''
		});
		const antes = await obtenerReceta(base, receta);
		await actualizarReceta(base, receta, {
			nombre: 'Galletas de mantequilla',
			piezas: 24,
			preparacion: ''
		});
		expect(await obtenerReceta(base, receta)).toMatchObject({
			id: receta,
			nombre: 'Galletas de mantequilla',
			piezas: 24,
			recargoPorciento: 80,
			preparacion: '',
			creadoEn: antes?.creadoEn
		});
	});

	it('al quitar el recargo propio el precio vuelve al recargo general', async () => {
		const base = baseNueva();
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas caras',
			piezas: 36,
			recargoPorciento: 100,
			preparacion: ''
		});
		await agregarLinea(base, receta, mantequilla, 400, 'g');
		await agregarLinea(base, receta, harina, 600, 'g');
		await agregarLinea(base, receta, huevos, 3, 'u');

		expect((await costoDeReceta(base, receta)).precioPiezaCentavos).toBe(4750);
		await guardarPrecioDeReceta(base, receta, {
			recargoPorciento: null,
			precioFijoCentavos: null
		});
		expect((await costoDeReceta(base, receta)).precioPiezaCentavos).toBe(3550);
	});

	it('actualizar una receta inexistente lanza un error', async () => {
		const base = baseNueva();
		await expect(
			actualizarReceta(base, 'no-existe', {
				nombre: 'Nada',
				piezas: 10,
				preparacion: ''
			})
		).rejects.toThrow('No existe la receta no-existe');
	});

	it('eliminar borra la receta y sus líneas sin tocar otra receta ni los ingredientes', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const tarta = await crearReceta(base, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, harina, 600, 'g');
		const lineaDeOtra = await agregarLinea(base, tarta, harina, 200, 'g');

		await eliminarReceta(base, galletas);

		expect(await obtenerReceta(base, galletas)).toBeUndefined();
		expect(await base.lineasDeReceta.where('recetaId').equals(galletas).toArray()).toEqual([]);
		expect(await base.lineasDeReceta.get(lineaDeOtra)).toMatchObject({ recetaId: tarta });
		expect(await base.ingredientes.get(harina)).toMatchObject({ nombre: 'Harina' });
	});

	it('eliminar una receta sin líneas funciona', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await eliminarReceta(base, receta);
		expect(await obtenerReceta(base, receta)).toBeUndefined();
	});

	it('agrega y lista los gastos de la receta en orden de alta', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarGastoDeReceta(base, receta, 'Gas', 3000, 'tanda', 20);
		await agregarGastoDeReceta(base, receta, 'Pasaje', 2000, 'tanda', 10);

		expect(await listarGastosDeReceta(base, receta)).toMatchObject([
			{ recetaId: receta, concepto: 'Gas', montoCentavos: 3000 },
			{ recetaId: receta, concepto: 'Pasaje', montoCentavos: 2000 }
		]);
	});

	it('lista solo los gastos de la receta pedida', async () => {
		const base = baseNueva();
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const tarta = await crearReceta(base, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarGastoDeReceta(base, galletas, 'Pasaje', 2000);
		await agregarGastoDeReceta(base, tarta, 'Gas', 3000);

		expect(await listarGastosDeReceta(base, galletas)).toMatchObject([
			{ concepto: 'Pasaje', montoCentavos: 2000 }
		]);
		expect(await listarGastosDeReceta(base, tarta)).toMatchObject([
			{ concepto: 'Gas', montoCentavos: 3000 }
		]);
	});

	it('elimina un gasto de receta y conserva los demás', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const pasaje = await agregarGastoDeReceta(base, receta, 'Pasaje', 2000);
		await agregarGastoDeReceta(base, receta, 'Gas', 3000);

		await eliminarGastoDeReceta(base, pasaje);

		expect(await listarGastosDeReceta(base, receta)).toMatchObject([
			{ concepto: 'Gas', montoCentavos: 3000 }
		]);
	});

	it('eliminarReceta borra también los gastos sin tocar otra receta', async () => {
		const base = baseNueva();
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const tarta = await crearReceta(base, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarGastoDeReceta(base, galletas, 'Pasaje', 2000);
		await agregarGastoDeReceta(base, tarta, 'Gas', 3000);

		await eliminarReceta(base, galletas);

		expect(await listarGastosDeReceta(base, galletas)).toEqual([]);
		expect(await listarGastosDeReceta(base, tarta)).toMatchObject([
			{ concepto: 'Gas', montoCentavos: 3000 }
		]);
	});

	it('guarda la preparación al crear la receta', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: 'Mezclar\nHornear'
		});
		expect((await obtenerReceta(base, receta))?.preparacion).toBe('Mezclar\nHornear');
	});

	it('guarda la preparación al actualizar la receta', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await actualizarReceta(base, receta, {
			nombre: 'Galletas',
			piezas: 36,
			preparacion: 'Acremar\nHornear 12 minutos'
		});
		expect((await obtenerReceta(base, receta))?.preparacion).toBe('Acremar\nHornear 12 minutos');
	});

	it('lee una receta vieja sin preparación como texto vacío', async () => {
		const base = baseNueva();
		await base.recetas.add({
			id: 'vieja',
			nombre: 'Vieja',
			piezas: 12,
			recargoPorciento: null,
			creadoEn: 1
		} as unknown as import('./db').RecetaGuardada);
		expect((await obtenerReceta(base, 'vieja'))?.preparacion).toBe('');
		expect((await listarRecetas(base)).find((receta) => receta.id === 'vieja')?.preparacion).toBe(
			''
		);
	});

	it('renombra el ingrediente y conserva todo lo demás', async () => {
		const base = baseNueva();
		const id = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		await renombrarIngrediente(base, id, 'Harina integral');
		expect(await base.ingredientes.get(id)).toMatchObject({
			id,
			nombre: 'Harina integral',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
	});

	it('renombrar un ingrediente inexistente lanza un error', async () => {
		const base = baseNueva();
		await expect(renombrarIngrediente(base, 'no-existe', 'Otro')).rejects.toThrow(
			'No existe el ingrediente no-existe'
		);
	});

	it('recetasQueUsan nombra solo las recetas que lo usan, ordenadas', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const tarta = await crearReceta(base, {
			nombre: 'Alfajores',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await crearReceta(base, {
			nombre: 'Pan',
			piezas: 4,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, harina, 600, 'g');
		await agregarLinea(base, tarta, harina, 200, 'g');
		expect(await recetasQueUsan(base, harina)).toEqual(['Alfajores', 'Galletas']);
	});

	it('recetasQueUsan no repite una receta que lo usa en dos líneas', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, harina, 600, 'g');
		await agregarLinea(base, galletas, harina, 100, 'g');
		expect(await recetasQueUsan(base, harina)).toEqual(['Galletas']);
	});

	it('eliminar un ingrediente sin uso borra también su historial', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const arroz = await ingrediente(base, {
			nombre: 'Arroz',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 70000,
			creadoEn: 1
		});
		await anotarPrecio(base, harina, 51000, 1000, 10);
		await anotarPrecio(base, harina, 52000, 1000, 20);
		await anotarPrecio(base, arroz, 71000, 1000, 15);
		await eliminarIngrediente(base, harina);
		expect(await base.ingredientes.get(harina)).toBeUndefined();
		expect(await historialDePrecios(base, harina)).toEqual([]);
		expect((await historialDePrecios(base, arroz)).map((cambio) => cambio.precioCentavos)).toEqual([
			71000, 70000
		]);
	});

	it('eliminar un ingrediente en uso lanza, nombra las recetas y no borra nada', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const tarta = await crearReceta(base, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, harina, 600, 'g');
		await agregarLinea(base, tarta, harina, 200, 'g');
		await anotarPrecio(base, harina, 51000, 1000, 10);
		await expect(eliminarIngrediente(base, harina)).rejects.toThrow('Galletas');
		await expect(eliminarIngrediente(base, harina)).rejects.toThrow('Tarta');
		expect(await base.ingredientes.get(harina)).toMatchObject({ nombre: 'Harina' });
		expect(await historialDePrecios(base, harina)).toHaveLength(2);
	});

	it('eliminar un ingrediente inexistente lanza un error', async () => {
		const base = baseNueva();
		await expect(eliminarIngrediente(base, 'no-existe')).rejects.toThrow(
			'No existe el ingrediente no-existe'
		);
	});

	it('obtiene una mercancía por su identificador', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Platos', 80);
		expect(await obtenerMercancia(base, id)).toMatchObject({
			id,
			nombre: 'Platos',
			recargoPorciento: 80
		});
		expect(await obtenerMercancia(base, 'no-existe')).toBeUndefined();
	});

	it('actualiza el nombre y conserva el recargo propio, el identificador y la fecha de alta', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Plato', 80);
		const antes = await obtenerMercancia(base, id);
		await actualizarMercancia(base, id, { nombre: 'Platos' });
		expect(await obtenerMercancia(base, id)).toMatchObject({
			id,
			nombre: 'Platos',
			recargoPorciento: 80,
			creadoEn: antes?.creadoEn
		});
	});

	it('actualizar una mercancía inexistente lanza un error', async () => {
		const base = baseNueva();
		await expect(actualizarMercancia(base, 'no-existe', { nombre: 'Nada' })).rejects.toThrow(
			'No existe la mercancía no-existe'
		);
	});

	it('al quitar el recargo propio el precio vuelve al recargo general', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Plato', 100);
		await registrarCompra(base, id, 10, 1500, [], 10);
		const conPropio = (await listarMercanciasConCosto(base)).find((item) => item.id === id);
		await guardarPrecioDeMercancia(base, id, {
			recargoPorciento: null,
			precioFijoCentavos: null
		});
		const conGeneral = (await listarMercanciasConCosto(base)).find((item) => item.id === id);
		expect(conPropio?.precioVentaCentavos).not.toBe(conGeneral?.precioVentaCentavos);
		expect(conGeneral?.precioVentaCentavos).toBe(2250);
	});

	it('usa el recargo propio de la mercancía antes que el general', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Plato', 100);
		await registrarCompra(base, id, 10, 1500, [], 10);
		expect((await listarMercanciasConCosto(base)).find((item) => item.id === id)).toMatchObject({
			precioVentaCentavos: 3000
		});
	});

	it('lista las compras de la más nueva a la más vieja con su costo unitario', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Platos', null);
		await registrarCompra(base, id, 10, 1500, [{ concepto: 'Pasaje', montoCentavos: 2000 }], 10);
		await registrarCompra(base, id, 2, 3000, [], 20);
		const compras = await listarComprasDeMercancia(base, id);
		expect(compras.map((compra) => compra.fecha)).toEqual([20, 10]);
		expect(compras[1]).toMatchObject({
			cantidad: 10,
			precioUnitarioCentavos: 1500,
			gastosCentavos: 2000,
			costoUnitarioCc: 170000
		});
		expect(compras[1].gastos).toEqual([{ concepto: 'Pasaje', montoCentavos: 2000 }]);
	});

	it('lista solo las compras de la mercancía pedida', async () => {
		const base = baseNueva();
		const platos = await crearMercancia(base, 'Platos', null);
		const tazas = await crearMercancia(base, 'Tazas', null);
		await registrarCompra(base, platos, 10, 1500, [], 10);
		await registrarCompra(base, tazas, 4, 2000, [], 20);
		expect(await listarComprasDeMercancia(base, platos)).toHaveLength(1);
		expect(await listarComprasDeMercancia(base, tazas)).toMatchObject([{ cantidad: 4 }]);
	});

	it('eliminar la compra más reciente hace que el precio salga de la anterior', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Plato', null);
		await registrarCompra(base, id, 10, 1500, [], 10);
		const reciente = await registrarCompra(base, id, 2, 3000, [], 20);
		await eliminarCompra(base, reciente);
		expect((await listarMercanciasConCosto(base))[0]).toMatchObject({ cantidad: 10 });
		expect(await listarComprasDeMercancia(base, id)).toHaveLength(1);
	});

	it('eliminar una compra borra también sus gastos sin tocar otra compra', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Plato', null);
		const primera = await registrarCompra(
			base,
			id,
			10,
			1500,
			[{ concepto: 'Pasaje', montoCentavos: 2000 }],
			10
		);
		await registrarCompra(base, id, 2, 3000, [{ concepto: 'Gasolina', montoCentavos: 1000 }], 20);
		await eliminarCompra(base, primera);
		expect(await base.gastosDeCompra.where('compraId').equals(primera).toArray()).toEqual([]);
		expect(await base.gastosDeCompra.count()).toBe(1);
	});

	it('eliminar la única compra deja la mercancía sin compras', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Plato', null);
		const compra = await registrarCompra(base, id, 10, 1500, [], 10);
		await eliminarCompra(base, compra);
		expect(await listarComprasDeMercancia(base, id)).toEqual([]);
		expect((await listarMercanciasConCosto(base))[0]).toMatchObject({
			cantidad: null,
			precioVentaCentavos: null
		});
	});

	it('eliminar la mercancía borra sus compras y gastos sin tocar otra mercancía', async () => {
		const base = baseNueva();
		const platos = await crearMercancia(base, 'Platos', null);
		const tazas = await crearMercancia(base, 'Tazas', null);
		await registrarCompra(
			base,
			platos,
			10,
			1500,
			[{ concepto: 'Pasaje', montoCentavos: 2000 }],
			10
		);
		await registrarCompra(
			base,
			tazas,
			4,
			2000,
			[{ concepto: 'Gasolina', montoCentavos: 1000 }],
			20
		);
		await eliminarMercancia(base, platos);
		expect(await obtenerMercancia(base, platos)).toBeUndefined();
		expect(await listarComprasDeMercancia(base, platos)).toEqual([]);
		expect(await listarComprasDeMercancia(base, tazas)).toHaveLength(1);
		expect(await base.gastosDeCompra.count()).toBe(1);
	});

	it('eliminar una mercancía sin compras funciona', async () => {
		const base = baseNueva();
		const id = await crearMercancia(base, 'Plato', null);
		await eliminarMercancia(base, id);
		expect(await obtenerMercancia(base, id)).toBeUndefined();
	});

	it('lista los clientes por nombre', async () => {
		const base = baseNueva();
		await crearCliente(base, { nombre: 'Mara', telefono: '123' });
		await crearCliente(base, { nombre: 'Alba', telefono: '' });
		await crearCliente(base, { nombre: 'Luz', telefono: '456' });

		expect((await listarClientes(base)).map(({ nombre }) => nombre)).toEqual([
			'Alba',
			'Luz',
			'Mara'
		]);
	});

	it('guarda el teléfono vacío y rechaza el nombre vacío al crear', async () => {
		const base = baseNueva();
		const id = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		expect(await base.clientes.get(id)).toMatchObject({ nombre: 'Alba', telefono: '' });
		await expect(crearCliente(base, { nombre: '  ', telefono: '' })).rejects.toThrow(
			'necesita un nombre'
		);
	});

	it('actualiza el nombre y el teléfono y conserva la fecha de alta', async () => {
		const base = baseNueva();
		const id = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		const antes = await base.clientes.get(id);
		await actualizarCliente(base, id, { nombre: 'Alba Ruiz', telefono: '123' });
		expect(await base.clientes.get(id)).toMatchObject({
			id,
			nombre: 'Alba Ruiz',
			telefono: '123',
			creadoEn: antes?.creadoEn
		});
	});

	it('actualizar rechaza el nombre vacío y el cliente inexistente', async () => {
		const base = baseNueva();
		const id = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		await expect(actualizarCliente(base, id, { nombre: '', telefono: '1' })).rejects.toThrow(
			'necesita un nombre'
		);
		await expect(
			actualizarCliente(base, 'no-existe', { nombre: 'Otro', telefono: '' })
		).rejects.toThrow('No existe el cliente no-existe');
		expect(await base.clientes.get(id)).toMatchObject({ nombre: 'Alba' });
	});

	it('eliminar un cliente libre lo borra', async () => {
		const base = baseNueva();
		const id = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		await eliminarCliente(base, id);
		expect(await base.clientes.get(id)).toBeUndefined();
	});

	it('eliminar un cliente inexistente lanza un error', async () => {
		const base = baseNueva();
		await expect(eliminarCliente(base, 'no-existe')).rejects.toThrow(
			'No existe el cliente no-existe'
		);
	});

	it('eliminar un cliente con un pedido lanza, dice 1 y no borra nada', async () => {
		const base = baseNueva();
		const id = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		await base.pedidos.add({
			id: 'pedido-1',
			clienteId: id,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: '',
			estado: 'pendiente',
			creadoEn: 1,
			entregadoEn: null
		});

		await expect(eliminarCliente(base, id)).rejects.toThrow(/1 pedidos/);
		expect(await base.clientes.get(id)).toMatchObject({ nombre: 'Alba' });
		expect(await base.pedidos.get('pedido-1')).toBeDefined();
	});

	it('eliminar un cliente con dos pedidos dice 2 y no borra nada', async () => {
		const base = baseNueva();
		const id = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		await base.pedidos.add({
			id: 'pedido-1',
			clienteId: id,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: '',
			estado: 'pendiente',
			creadoEn: 1,
			entregadoEn: null
		});
		await base.pedidos.add({
			id: 'pedido-2',
			clienteId: id,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: '',
			estado: 'pendiente',
			creadoEn: 2,
			entregadoEn: null
		});

		await expect(eliminarCliente(base, id)).rejects.toThrow(/2 pedidos/);
		expect(await base.clientes.get(id)).toMatchObject({ nombre: 'Alba' });
		expect(await base.pedidos.count()).toBe(2);
	});

	async function recetaGalletas(base: BaseDeDatos): Promise<string> {
		const mantequilla = await ingrediente(base, {
			nombre: 'Mantequilla',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100000
		});
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 60000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, mantequilla, 400, 'g');
		await agregarLinea(base, receta, harina, 600, 'g');
		await agregarLinea(base, receta, huevos, 3, 'u');
		return receta;
	}

	it('crearPedido guarda un pendiente con entregadoEn nulo, con y sin cliente', async () => {
		const base = baseNueva();
		const cliente = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		const conCliente = await crearPedido(base, {
			clienteId: cliente,
			fechaEntrega: '2026-10-05',
			adelantoCentavos: 20000,
			notas: 'Para el lunes'
		});
		const sinCliente = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});

		expect(await obtenerPedido(base, conCliente)).toMatchObject({
			clienteId: cliente,
			fechaEntrega: '2026-10-05',
			pagos: [expect.objectContaining({ montoCentavos: 20000 })],
			notas: 'Para el lunes',
			estado: 'pendiente',
			entregadoEn: null
		});
		expect(await obtenerPedido(base, sinCliente)).toMatchObject({
			clienteId: null,
			estado: 'pendiente',
			entregadoEn: null
		});
		expect(await obtenerPedido(base, 'no-existe')).toBeUndefined();
	});

	it('crearPedido rechaza fecha mala, adelanto negativo y cliente inexistente', async () => {
		const base = baseNueva();
		await expect(
			crearPedido(base, { clienteId: null, fechaEntrega: '5/10', adelantoCentavos: 0, notas: '' })
		).rejects.toThrow('fecha');
		await expect(
			crearPedido(base, { clienteId: null, fechaEntrega: '', adelantoCentavos: -1, notas: '' })
		).rejects.toThrow('adelanto');
		await expect(
			crearPedido(base, { clienteId: 'nadie', fechaEntrega: '', adelantoCentavos: 0, notas: '' })
		).rejects.toThrow('No existe el cliente nadie');
		expect(await base.pedidos.count()).toBe(0);
	});

	it('actualizarPedido cambia los datos y conserva estado, entrega y pagos', async () => {
		const base = baseNueva();
		const alba = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		const mara = await crearCliente(base, { nombre: 'Mara', telefono: '' });
		const id = await crearPedido(base, {
			clienteId: alba,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: '',
			creadoEn: 7
		});
		const galletas = await recetaGalletas(base);
		await agregarLineaDePedido(base, id, { tipo: 'receta', refId: galletas, cantidad: 1 });
		await marcarEntregado(base, id, 100);

		await actualizarPedido(base, id, {
			clienteId: mara,
			fechaEntrega: '2026-10-06',
			notas: 'Cambio'
		});
		expect(await obtenerPedido(base, id)).toMatchObject({
			clienteId: mara,
			fechaEntrega: '2026-10-06',
			pagos: [],
			notas: 'Cambio',
			estado: 'entregado',
			entregadoEn: 100,
			creadoEn: 7
		});
		await expect(
			actualizarPedido(base, 'no-existe', {
				clienteId: null,
				fechaEntrega: '',
				notas: ''
			})
		).rejects.toThrow('No existe el pedido no-existe');
		await expect(
			actualizarPedido(base, id, {
				clienteId: 'nadie',
				fechaEntrega: '',
				notas: ''
			})
		).rejects.toThrow('No existe el cliente nadie');
	});

	it('eliminarPedido borra el pedido y sus líneas sin tocar otro pedido', async () => {
		const base = baseNueva();
		const galletas = await recetaGalletas(base);
		const uno = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		const otro = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, uno, { tipo: 'receta', refId: galletas, cantidad: 24 });
		const lineaOtra = await agregarLineaDePedido(base, otro, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 1
		});

		await eliminarPedido(base, uno);

		expect(await obtenerPedido(base, uno)).toBeUndefined();
		expect(await listarLineasDePedido(base, uno)).toEqual([]);
		expect(await obtenerPedido(base, otro)).toBeDefined();
		expect(await base.lineasDePedido.get(lineaOtra.id)).toBeDefined();
	});

	it('listarPedidos deja al final el pendiente sin fecha aunque se haya creado primero', async () => {
		const base = baseNueva();
		const datos = { clienteId: null, adelantoCentavos: 0, notas: '' };
		const sinFecha = await crearPedido(base, { ...datos, fechaEntrega: '' });
		const tarde = await crearPedido(base, { ...datos, fechaEntrega: '2026-10-10' });
		const pronto = await crearPedido(base, { ...datos, fechaEntrega: '2026-10-02' });

		const lista = await listarPedidos(base);
		expect(lista.map((pedido) => pedido.id)).toEqual([pronto, tarde, sinFecha]);
	});

	it('listarPedidos ordena pendientes por fecha y entregados por entrega real', async () => {
		const base = baseNueva();
		const alba = await crearCliente(base, { nombre: 'Alba', telefono: '123' });
		const galletas = await recetaGalletas(base);
		const tarde = await crearPedido(base, {
			clienteId: alba,
			fechaEntrega: '2026-10-10',
			adelantoCentavos: 20000,
			notas: ''
		});
		const pronto = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-10-02',
			adelantoCentavos: 0,
			notas: ''
		});
		const sinFecha = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 90000,
			notas: ''
		});
		await agregarLineaDePedido(base, tarde, { tipo: 'receta', refId: galletas, cantidad: 24 });
		await agregarLineaDePedido(base, pronto, { tipo: 'receta', refId: galletas, cantidad: 1 });
		await agregarLineaDePedido(base, sinFecha, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 1
		});
		const vieja = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		const nueva = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, vieja, { tipo: 'receta', refId: galletas, cantidad: 1 });
		await agregarLineaDePedido(base, nueva, { tipo: 'receta', refId: galletas, cantidad: 1 });
		await marcarEntregado(base, vieja, 10);
		await marcarEntregado(base, nueva, 20);

		const lista = await listarPedidos(base);
		expect(lista.map((pedido) => pedido.id)).toEqual([pronto, tarde, sinFecha, nueva, vieja]);
		expect(lista[1]).toMatchObject({
			nombreCliente: 'Alba',
			telefonoCliente: '123',
			totalCentavos: 85200,
			saldoCentavos: 65200,
			cantidadLineas: 1
		});
		expect(lista[2]).toMatchObject({ nombreCliente: null, telefonoCliente: '', saldoCentavos: 0 });
	});

	it('listarPedidosDeCliente trae solo los pedidos del cliente en el orden de Pedidos', async () => {
		const base = baseNueva();
		const alba = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		const mara = await crearCliente(base, { nombre: 'Mara', telefono: '' });
		const tarde = await crearPedido(base, {
			clienteId: alba,
			fechaEntrega: '2026-10-10',
			adelantoCentavos: 0,
			notas: ''
		});
		await crearPedido(base, {
			clienteId: mara,
			fechaEntrega: '2026-10-02',
			adelantoCentavos: 0,
			notas: ''
		});
		const pronto = await crearPedido(base, {
			clienteId: alba,
			fechaEntrega: '2026-10-02',
			adelantoCentavos: 0,
			notas: ''
		});

		const lista = await listarPedidosDeCliente(base, alba);
		expect(lista.map((pedido) => pedido.id)).toEqual([pronto, tarde]);
		expect(lista[0]).toMatchObject({ nombreCliente: 'Alba' });
	});

	it('listarPedidosDeCliente queda vacía cuando el cliente no tiene pedidos', async () => {
		const base = baseNueva();
		const alba = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		const mara = await crearCliente(base, { nombre: 'Mara', telefono: '' });
		await crearPedido(base, {
			clienteId: mara,
			fechaEntrega: '2026-10-02',
			adelantoCentavos: 0,
			notas: ''
		});

		await expect(listarPedidosDeCliente(base, alba)).resolves.toEqual([]);
	});
});

describe('lista del mercado', () => {
	async function recetaPan(base: BaseDeDatos): Promise<string> {
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 3000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 6000
		});
		const pan = await crearReceta(base, {
			nombre: 'Pan',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, pan, harina, 500, 'g');
		await agregarLinea(base, pan, huevos, 2, 'u');
		return pan;
	}

	it('suma 2.5 tandas de pan con su costo', async () => {
		const base = baseNueva();
		const pan = await recetaPan(base);

		expect(await listaDelMercado(base, [{ recetaId: pan, tandas: 2.5 }])).toEqual({
			items: [
				{
					ingredienteId: expect.any(String),
					nombre: 'Harina',
					familia: 'peso',
					cantidad: 1250,
					costoCc: 375000
				},
				{
					ingredienteId: expect.any(String),
					nombre: 'Huevos',
					familia: 'conteo',
					cantidad: 5,
					costoCc: 250000
				}
			],
			totalCc: 625000,
			faltantes: []
		});
	});

	it('devuelve vacio con cero tandas', async () => {
		const base = baseNueva();
		const pan = await recetaPan(base);

		expect(await listaDelMercado(base, [{ recetaId: pan, tandas: 0 }])).toEqual({
			items: [],
			totalCc: 0,
			faltantes: []
		});
		expect(await listaDelMercado(base, [])).toEqual({ items: [], totalCc: 0, faltantes: [] });
	});

	it('ignora la receta que no existe', async () => {
		const base = baseNueva();
		const pan = await recetaPan(base);

		expect(await listaDelMercado(base, [{ recetaId: 'no-existe', tandas: 2 }])).toEqual({
			items: [],
			totalCc: 0,
			faltantes: []
		});
		const lista = await listaDelMercado(base, [
			{ recetaId: 'no-existe', tandas: 2 },
			{ recetaId: pan, tandas: 1 }
		]);
		expect(lista.items).toHaveLength(2);
		expect(lista.totalCc).toBe(250000);
	});

	it('lleva a faltantes el ingrediente borrado', async () => {
		const base = baseNueva();
		const pan = await recetaPan(base);
		const lineas = await base.lineasDeReceta.where('recetaId').equals(pan).toArray();
		const harinaId = lineas.find((linea) => linea.cantidad === 500)?.ingredienteId ?? '';
		await base.ingredientes.delete(harinaId);

		const lista = await listaDelMercado(base, [{ recetaId: pan, tandas: 1 }]);
		expect(lista.faltantes).toEqual([harinaId]);
		expect(lista.items.map((item) => item.nombre)).toEqual(['Huevos']);
		expect(lista.totalCc).toBe(100000);
	});
});

describe('tandas de pedidos pendientes', () => {
	async function recetaPan(base: BaseDeDatos): Promise<string> {
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 3000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 6000
		});
		const pan = await crearReceta(base, {
			nombre: 'Pan',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, pan, harina, 500, 'g');
		await agregarLinea(base, pan, huevos, 2, 'u');
		return pan;
	}

	async function pedidoConPiezas(
		base: BaseDeDatos,
		receta: string,
		piezas: number
	): Promise<string> {
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: receta, cantidad: piezas });
		return pedido;
	}

	it('suma dos pendientes de pan y redondea a 3 tandas', async () => {
		const base = baseNueva();
		const pan = await recetaPan(base);
		await pedidoConPiezas(base, pan, 24);
		await pedidoConPiezas(base, pan, 6);

		expect(await tandasDePedidosPendientes(base)).toEqual([
			{ recetaId: pan, nombre: 'Pan', piezas: 30, piezasPorTanda: 10, tandas: 3 }
		]);
	});

	it('no cuenta el pedido entregado', async () => {
		const base = baseNueva();
		const pan = await recetaPan(base);
		await pedidoConPiezas(base, pan, 24);
		await pedidoConPiezas(base, pan, 6);
		const entregado = await pedidoConPiezas(base, pan, 100);
		await marcarEntregado(base, entregado, 50);

		expect(await tandasDePedidosPendientes(base)).toEqual([
			{ recetaId: pan, nombre: 'Pan', piezas: 30, piezasPorTanda: 10, tandas: 3 }
		]);
	});

	it('ignora la receta borrada y ordena por nombre', async () => {
		const base = baseNueva();
		const pan = await recetaPan(base);
		const harina = await ingrediente(base, {
			nombre: 'Harina extra',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 3000
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, harina, 600, 'g');
		await pedidoConPiezas(base, pan, 10);
		await pedidoConPiezas(base, galletas, 36);
		await eliminarReceta(base, galletas);

		expect(await tandasDePedidosPendientes(base)).toEqual([
			{ recetaId: pan, nombre: 'Pan', piezas: 10, piezasPorTanda: 10, tandas: 1 }
		]);
	});

	it('no cuenta las lineas de mercancia', async () => {
		const base = baseNueva();
		const pan = await recetaPan(base);
		await pedidoConPiezas(base, pan, 10);
		const mercancia = await crearMercancia(base, 'Plato', null);
		await registrarCompra(base, mercancia, 10, 1500, [], 10);
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, pedido, {
			tipo: 'mercancia',
			refId: mercancia,
			cantidad: 5
		});

		expect(await tandasDePedidosPendientes(base)).toEqual([
			{ recetaId: pan, nombre: 'Pan', piezas: 10, piezasPorTanda: 10, tandas: 1 }
		]);
		expect(await tandasDePedidosPendientes(baseNueva())).toEqual([]);
	});
});

describe('aviso de precio', () => {
	async function recetaPan(base: BaseDeDatos): Promise<{ pan: string; harina: string }> {
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 3000
		});
		const huevos = await ingrediente(base, {
			nombre: 'Huevos',
			familia: 'conteo',
			cantidadBase: 12,
			precioCentavos: 6000
		});
		const pan = await crearReceta(base, {
			nombre: 'Pan',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, pan, harina, 500, 'g');
		await agregarLinea(base, pan, huevos, 2, 'u');
		return { pan, harina };
	}

	it('sube la harina a 36 con porciento 20 y el pan pasa de 400 a 450', async () => {
		const base = baseNueva();
		const { pan, harina } = await recetaPan(base);
		expect((await costoDeReceta(base, pan)).precioPiezaCentavos).toBe(400);

		const impacto = await anotarPrecioConImpacto(base, harina, 3600, 1000, 20);

		expect(impacto).toEqual({
			nombre: 'Harina',
			familia: 'peso',
			antes: { precioCentavos: 3000, cantidadBase: 1000 },
			despues: { precioCentavos: 3600, cantidadBase: 1000 },
			porciento: 20,
			recetas: [
				{
					nombre: 'Pan',
					precioAntesCentavos: 400,
					precioDespuesCentavos: 450,
					precioFijo: false,
					gananciaDespuesCc: 17000
				}
			]
		});
		expect((await costoDeReceta(base, pan)).precioPiezaCentavos).toBe(450);
		expect(await base.ingredientes.get(harina)).toMatchObject({
			precioCentavos: 3600,
			cantidadBase: 1000
		});
		expect(
			(await historialDePrecios(base, harina)).find((cambio) => cambio.fecha === 20)
		).toMatchObject({
			precioCentavos: 3600,
			cantidadBase: 1000,
			fecha: 20
		});
	});

	it('baja la harina a 24 con porciento menos 20', async () => {
		const base = baseNueva();
		const { harina } = await recetaPan(base);

		const impacto = await anotarPrecioConImpacto(base, harina, 2400, 1000);

		expect(impacto.porciento).toBe(-20);
		expect(impacto.recetas).toEqual([
			{
				nombre: 'Pan',
				precioAntesCentavos: 400,
				precioDespuesCentavos: 350,
				precioFijo: false,
				gananciaDespuesCc: 13000
			}
		]);
	});

	it('cambia la presentacion a 27 por 900 con porciento cero', async () => {
		const base = baseNueva();
		const { harina } = await recetaPan(base);

		const impacto = await anotarPrecioConImpacto(base, harina, 2700, 900);

		expect(impacto.porciento).toBe(0);
		expect(impacto).toMatchObject({
			antes: { precioCentavos: 3000, cantidadBase: 1000 },
			despues: { precioCentavos: 2700, cantidadBase: 900 }
		});
		expect(impacto.recetas).toEqual([
			{
				nombre: 'Pan',
				precioAntesCentavos: 400,
				precioDespuesCentavos: 400,
				precioFijo: false,
				gananciaDespuesCc: 15000
			}
		]);
	});

	it('devuelve recetas vacia si nadie usa el ingrediente', async () => {
		const base = baseNueva();
		await recetaPan(base);
		const sal = await ingrediente(base, {
			nombre: 'Sal',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 2000
		});

		const impacto = await anotarPrecioConImpacto(base, sal, 2400, 1000);

		expect(impacto).toMatchObject({ nombre: 'Sal', porciento: 20, recetas: [] });
		expect(await base.ingredientes.get(sal)).toMatchObject({ precioCentavos: 2400 });
	});

	it('ordena las recetas afectadas por nombre', async () => {
		const base = baseNueva();
		const { harina } = await recetaPan(base);
		const otra = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 10,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, otra, harina, 500, 'g');

		const impacto = await anotarPrecioConImpacto(base, harina, 3600, 1000);

		expect(impacto.recetas.map((receta) => receta.nombre)).toEqual(['Galletas', 'Pan']);
		expect(impacto.recetas).toHaveLength(2);
	});

	it('lanza como anotarPrecio si el ingrediente no existe y no guarda nada', async () => {
		const base = baseNueva();
		await expect(anotarPrecioConImpacto(base, 'no-existe', 3600, 1000)).rejects.toThrow(
			'No existe el ingrediente no-existe'
		);
		expect(await base.cambiosDePrecio.count()).toBe(0);
	});
});

describe('decoraciones de recetas', () => {
	it('crea, lista y obtiene decoraciones ordenadas por nombre', async () => {
		const base = baseNueva();
		const crema = await crearDecoracion(base, {
			nombre: 'Crema',
			precioCentavos: 200,
			creadoEn: 5
		});
		await crearDecoracion(base, { nombre: 'Cerezos', precioCentavos: 350, creadoEn: 6 });

		expect((await listarDecoraciones(base)).map((decoracion) => decoracion.nombre)).toEqual([
			'Cerezos',
			'Crema'
		]);
		expect(await obtenerDecoracion(base, crema)).toMatchObject({
			nombre: 'Crema',
			precioCentavos: 200,
			creadoEn: 5
		});
		expect(await obtenerDecoracion(base, 'no-existe')).toBeUndefined();
	});

	it('pone una fecha de alta al crear una decoración sin fecha', async () => {
		const base = baseNueva();
		const id = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });
		expect(typeof (await obtenerDecoracion(base, id))?.creadoEn).toBe('number');
	});

	it('actualiza el nombre y el precio sin cambiar la fecha de alta', async () => {
		const base = baseNueva();
		const id = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200, creadoEn: 5 });
		await actualizarDecoracion(base, id, { nombre: 'Dulce de leche', precioCentavos: 250 });

		expect(await obtenerDecoracion(base, id)).toMatchObject({
			nombre: 'Dulce de leche',
			precioCentavos: 250,
			creadoEn: 5
		});
	});

	it('rechaza actualizar una decoración que no existe', async () => {
		const base = baseNueva();
		await expect(
			actualizarDecoracion(base, 'no-existe', { nombre: 'Crema', precioCentavos: 200 })
		).rejects.toThrow('No existe la decoración no-existe');
	});

	it('marca sin duplicar y desmarca lo que no está sin fallar', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });

		await marcarDecoracionDeReceta(base, receta, crema, true);
		await marcarDecoracionDeReceta(base, receta, crema, true);
		expect(await base.decoracionesDeReceta.count()).toBe(1);
		await marcarDecoracionDeReceta(base, receta, crema, false);
		await marcarDecoracionDeReceta(base, receta, crema, false);
		expect(await base.decoracionesDeReceta.count()).toBe(0);
		expect(await listarDecoracionesDeReceta(base, receta)).toEqual([]);
	});

	it('rechaza marcar si falta la receta o la decoración', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });

		await expect(marcarDecoracionDeReceta(base, 'no-receta', crema, true)).rejects.toThrow(
			'No existe la receta no-receta'
		);
		await expect(marcarDecoracionDeReceta(base, receta, 'no-decoracion', true)).rejects.toThrow(
			'No existe la decoración no-decoracion'
		);
	});

	it('lista las decoraciones marcadas con nombre y precio, sin las inexistentes', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });
		const cerezos = await crearDecoracion(base, { nombre: 'Cerezos', precioCentavos: 350 });
		await marcarDecoracionDeReceta(base, receta, crema, true);
		await marcarDecoracionDeReceta(base, receta, cerezos, true);
		await base.decoracionesDeReceta.add({
			id: 'huerfana',
			recetaId: receta,
			decoracionId: 'no-existe'
		});

		expect(await listarDecoracionesDeReceta(base, receta)).toEqual([
			{ decoracionId: cerezos, nombre: 'Cerezos', precioCentavos: 350 },
			{ decoracionId: crema, nombre: 'Crema', precioCentavos: 200 }
		]);
	});

	it('nombra ordenadas las recetas que usan una decoración', async () => {
		const base = baseNueva();
		const tarta = await crearReceta(base, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });
		await marcarDecoracionDeReceta(base, tarta, crema, true);
		await marcarDecoracionDeReceta(base, galletas, crema, true);

		expect(await recetasQueUsanDecoracion(base, crema)).toEqual(['Galletas', 'Tarta']);
	});

	it('no elimina una decoración usada y nombra las recetas', async () => {
		const base = baseNueva();
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });
		await marcarDecoracionDeReceta(base, galletas, crema, true);

		await expect(eliminarDecoracion(base, crema)).rejects.toThrow(
			'No se puede eliminar Crema porque la usan estas recetas: ' +
				'Galletas. Quítala primero de esas recetas.'
		);
		expect(await obtenerDecoracion(base, crema)).toBeDefined();
	});

	it('elimina una decoración sin uso junto con sus marcas huérfanas', async () => {
		const base = baseNueva();
		const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });
		await base.decoracionesDeReceta.add({
			id: 'huerfana',
			recetaId: 'no-existe',
			decoracionId: crema
		});

		await eliminarDecoracion(base, crema);

		expect(await obtenerDecoracion(base, crema)).toBeUndefined();
		expect(await base.decoracionesDeReceta.count()).toBe(0);
	});

	it('eliminarReceta borra también sus marcas de decoración', async () => {
		const base = baseNueva();
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		const tarta = await crearReceta(base, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });
		await marcarDecoracionDeReceta(base, galletas, crema, true);
		await marcarDecoracionDeReceta(base, tarta, crema, true);

		await eliminarReceta(base, galletas);

		expect(await listarDecoracionesDeReceta(base, galletas)).toEqual([]);
		expect(await listarDecoracionesDeReceta(base, tarta)).toHaveLength(1);
	});

	it('una decoración de dos pesos sube el costo por pieza y el total de la tanda', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, harina, 600, 'g');
		const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });
		await marcarDecoracionDeReceta(base, receta, crema, true);

		expect(await costoDeReceta(base, receta)).toMatchObject({
			decoracionesCc: 720000,
			totalCc: 3720000,
			porPiezaCc: 103333,
			precioPiezaCentavos: 1550,
			gananciaPiezaCc: 51667,
			precioDocenaCentavos: 18600
		});
	});

	it('sin piezas deja nulos los derivados aunque haya decoraciones marcadas', async () => {
		const base = baseNueva();
		const harina = await ingrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 50000
		});
		const receta = await crearReceta(base, {
			nombre: 'Prueba',
			piezas: 0,
			recargoPorciento: 25,
			preparacion: ''
		});
		await agregarLinea(base, receta, harina, 600, 'g');
		const crema = await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });
		await marcarDecoracionDeReceta(base, receta, crema, true);

		expect(await costoDeReceta(base, receta)).toMatchObject({
			decoracionesCc: 0,
			totalCc: 3000000,
			porPiezaCc: null,
			precioPiezaCentavos: null,
			gananciaPiezaCc: null,
			precioDocenaCentavos: null
		});
	});

	it('informa que hay datos cuando solo existe una decoración', async () => {
		const base = baseNueva();
		await crearDecoracion(base, { nombre: 'Crema', precioCentavos: 200 });
		expect(await hayDatosCargados(base)).toBe(true);
	});
});
