import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
	agregarLinea,
	anotarPrecio,
	crearCliente,
	crearIngrediente,
	crearMercancia,
	crearPedido,
	crearReceta,
	guardarAjustes,
	leerDatosDeMiga,
	leerEstadoDeMascota,
	registrarCompra
} from '$lib/datos/consultas';
import type { SeccionMiga } from '$lib/dominio/miga';
import { BaseDeDatos, type IngredienteGuardado } from '../db';

const ahora = new Date(2026, 11, 23, 12, 0, 0).getTime();
const SECCIONES: readonly SeccionMiga[] = [
	'inicio',
	'pedidos',
	'ingredientes',
	'recetas',
	'mercancias',
	'compras',
	'ajustes'
];

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-miga-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('leerDatosDeMiga', () => {
	it('toma la fecha de precio más reciente y deja al ingrediente no tocado como el más viejo', async () => {
		const base = baseNueva();
		const harina = await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 2000,
			creadoEn: new Date(2026, 10, 13, 12, 0, 0).getTime()
		});
		await crearIngrediente(base, {
			nombre: 'Azúcar',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 3000,
			creadoEn: new Date(2026, 10, 20, 12, 0, 0).getTime()
		});
		await anotarPrecio(base, harina, 2500, 1000, new Date(2026, 10, 22, 12, 0, 0).getTime());

		expect(await leerDatosDeMiga('ingredientes', base, ahora)).toEqual({
			seccion: 'ingredientes',
			situacion: { cantidad: 2, masViejo: { nombre: 'Azúcar', dias: 33 } }
		});
	});

	it('recurre a creadoEn sin cambios de precio y deja fuera al que no tiene fecha', async () => {
		const base = baseNueva();
		await base.ingredientes.add({
			id: 'sin-cambios',
			nombre: 'Sal',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 100,
			creadoEn: new Date(2026, 11, 18, 12, 0, 0).getTime()
		});
		await base.ingredientes.add({
			id: 'sin-fecha',
			nombre: 'Pimienta',
			familia: 'peso',
			cantidadBase: 100,
			precioCentavos: 200
		} as IngredienteGuardado);

		expect(await leerDatosDeMiga('ingredientes', base, ahora)).toEqual({
			seccion: 'ingredientes',
			situacion: { cantidad: 1, masViejo: { nombre: 'Sal', dias: 5 } }
		});
	});

	it('cuenta las líneas de cada receta y las que no tienen ingredientes', async () => {
		const base = baseNueva();
		const ingrediente = await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 2000,
			creadoEn: ahora
		});
		const galletas = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await crearReceta(base, {
			nombre: 'Tarta',
			piezas: 8,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, galletas, ingrediente, 100, 'g');
		await agregarLinea(base, galletas, ingrediente, 200, 'g');

		expect(await leerDatosDeMiga('recetas', base, ahora)).toEqual({
			seccion: 'recetas',
			situacion: { cantidad: 2, sinIngredientes: 1 }
		});
	});

	it('elige la mercancía de más ganancia en centavos y trae la moneda de los ajustes', async () => {
		const base = baseNueva();
		const moneda = { codigo: 'USD', decimales: 2, multiploRedondeoCentavos: 50 };
		await guardarAjustes(base, { moneda });
		const platos = await crearMercancia(base, 'Platos', 50);
		await registrarCompra(base, platos, 10, 1500, [], ahora);
		const tazas = await crearMercancia(base, 'Tazas', 60);
		await registrarCompra(base, tazas, 10, 2000, [], ahora);

		expect(await leerDatosDeMiga('mercancias', base, ahora)).toEqual({
			seccion: 'mercancias',
			situacion: { cantidad: 2, masGanancia: { nombre: 'Tazas', gananciaCentavos: 1200 } },
			moneda
		});
	});

	it('cuenta las filas de ingredientes, recetas, mercancías y pedidos', async () => {
		const base = baseNueva();
		for (const nombre of ['Harina', 'Azúcar']) {
			await crearIngrediente(base, {
				nombre,
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 2000,
				creadoEn: ahora
			});
		}
		await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await crearMercancia(base, 'Platos', null);
		await crearMercancia(base, 'Tazas', null);
		for (let i = 0; i < 3; i++) {
			await crearPedido(base, {
				clienteId: null,
				fechaEntrega: '',
				adelantoCentavos: 0,
				notas: ''
			});
		}

		expect(await leerDatosDeMiga('ajustes', base, ahora)).toEqual({
			seccion: 'ajustes',
			situacion: { ingredientes: 2, recetas: 1, mercancias: 2, pedidos: 3 }
		});
	});

	it('el estado de inicio coincide con leerEstadoDeMascota y trae la moneda de los ajustes', async () => {
		const base = baseNueva();
		const fecha = new Date(2026, 11, 20, 12, 0, 0).getTime();
		const moneda = { codigo: 'USD', decimales: 2, multiploRedondeoCentavos: 50 };
		await guardarAjustes(base, { moneda });
		await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-20',
			adelantoCentavos: 0,
			notas: ''
		});

		expect(await leerDatosDeMiga('inicio', base, fecha)).toEqual({
			seccion: 'inicio',
			estado: await leerEstadoDeMascota(base, fecha),
			moneda
		});
	});

	it('lee en pedidos la próxima entrega con su cliente', async () => {
		const base = baseNueva();
		const alba = await crearCliente(base, { nombre: 'Alba', telefono: '' });
		await crearPedido(base, {
			clienteId: alba,
			fechaEntrega: '2026-12-20',
			adelantoCentavos: 0,
			notas: '',
			creadoEn: ahora - 2000
		});
		await crearPedido(base, {
			clienteId: alba,
			fechaEntrega: '2026-12-26',
			adelantoCentavos: 0,
			notas: '',
			creadoEn: ahora - 1000
		});

		expect(await leerDatosDeMiga('pedidos', base, ahora)).toEqual({
			seccion: 'pedidos',
			situacion: { nombre: 'Alba', dias: 3 }
		});
	});

	it('no nombra en compras un ingrediente eliminado aunque quede un cambio de precio suelto', async () => {
		const base = baseNueva();
		await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 2000,
			creadoEn: new Date(2026, 11, 22, 12, 0, 0).getTime()
		});
		await base.cambiosDePrecio.add({
			id: 'cambio-huerfano',
			ingredienteId: 'eliminado',
			precioCentavos: 1000,
			cantidadBase: 1000,
			fecha: ahora
		});

		expect(await leerDatosDeMiga('compras', base, ahora)).toEqual({
			seccion: 'compras',
			situacion: { nombre: 'Harina', dias: 1 }
		});
	});

	it('no lanza en ninguna sección con la base vacía', async () => {
		const base = baseNueva();
		expect(await leerDatosDeMiga('inicio', base, ahora)).toEqual({
			seccion: 'inicio',
			estado: await leerEstadoDeMascota(base, ahora),
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 }
		});
		expect(await leerDatosDeMiga('pedidos', base, ahora)).toEqual({
			seccion: 'pedidos',
			situacion: null
		});
		expect(await leerDatosDeMiga('compras', base, ahora)).toEqual({
			seccion: 'compras',
			situacion: null
		});
		expect(await leerDatosDeMiga('ingredientes', base, ahora)).toEqual({
			seccion: 'ingredientes',
			situacion: { cantidad: 0, masViejo: null }
		});
		expect(await leerDatosDeMiga('recetas', base, ahora)).toEqual({
			seccion: 'recetas',
			situacion: { cantidad: 0, sinIngredientes: 0 }
		});
		expect(await leerDatosDeMiga('mercancias', base, ahora)).toEqual({
			seccion: 'mercancias',
			situacion: { cantidad: 0, masGanancia: null },
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 }
		});
		expect(await leerDatosDeMiga('ajustes', base, ahora)).toEqual({
			seccion: 'ajustes',
			situacion: { ingredientes: 0, recetas: 0, mercancias: 0, pedidos: 0 }
		});
	});

	it('solo lee, sin escribir en ninguna tabla', async () => {
		const base = baseNueva();
		await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 2000,
			creadoEn: ahora
		});
		const antes = await Promise.all(base.tables.map((tabla) => tabla.count()));
		for (const seccion of SECCIONES) {
			await leerDatosDeMiga(seccion, base, ahora);
		}
		const despues = await Promise.all(base.tables.map((tabla) => tabla.count()));
		expect(despues).toEqual(antes);
	});
});
