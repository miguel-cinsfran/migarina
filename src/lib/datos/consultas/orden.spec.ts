import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
	agregarGastoDeReceta,
	agregarLinea,
	agregarLineaDePedido,
	cambiarLinea,
	cambiarLineaDePedido,
	crearIngrediente,
	crearPedido,
	crearReceta,
	duplicarReceta,
	listarGastosDeReceta,
	listarLineas,
	listarLineasDePedido,
	repetirPedido
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';
import { VERSION_EXPORTE } from '../esquema';
import { aplicarImportacion, armarExportacion, leerArchivo } from '../respaldo';

const AHORA = 1700000000000;
let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-orden-${numero++}`);
	bases.push(base);
	return base;
}

async function seisIngredientes(base: BaseDeDatos): Promise<string[]> {
	const ids: string[] = [];
	for (let i = 1; i <= 6; i++) {
		ids.push(
			await crearIngrediente(base, {
				nombre: `Ingrediente ${i}`,
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 10000
			})
		);
	}
	return ids;
}

async function recetaConSeisLineas(base: BaseDeDatos): Promise<string> {
	const ingredientes = await seisIngredientes(base);
	const receta = await crearReceta(base, {
		nombre: 'Galletas',
		piezas: 12,
		recargoPorciento: null,
		preparacion: ''
	});
	for (const ingredienteId of ingredientes) {
		await agregarLinea(base, receta, ingredienteId, 100, 'g');
	}
	return receta;
}

async function pedidoConSeisProductos(base: BaseDeDatos): Promise<string> {
	const pedido = await crearPedido(base, {
		clienteId: null,
		fechaEntrega: '',
		adelantoCentavos: 0,
		notas: ''
	});
	for (let i = 1; i <= 6; i++) {
		const receta = await crearReceta(base, {
			nombre: `Producto ${i}`,
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: receta,
			cantidad: i,
			precioUnitarioCentavos: 1000 * i
		});
	}
	return pedido;
}

beforeEach(() => {
	vi.spyOn(Date, 'now').mockReturnValue(AHORA);
});

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('orden de carga', () => {
	it('seis ingredientes salen en el orden en que se agregaron y también en la copia', async () => {
		const base = baseNueva();
		const receta = await recetaConSeisLineas(base);
		const esperado = Array.from({ length: 6 }, (_, i) => `Ingrediente ${i + 1}`);

		expect((await listarLineas(base, receta)).map((linea) => linea.nombre)).toEqual(esperado);

		const copia = await duplicarReceta(base, receta, 'Galletas (copia)', AHORA + 100);
		expect((await listarLineas(base, copia)).map((linea) => linea.nombre)).toEqual(esperado);
	});

	it('seis productos de un pedido salen en el orden de alta y también al repetirlo', async () => {
		const base = baseNueva();
		const pedido = await pedidoConSeisProductos(base);
		const esperado = Array.from({ length: 6 }, (_, i) => `Producto ${i + 1}`);

		expect((await listarLineasDePedido(base, pedido)).map((linea) => linea.nombre)).toEqual(
			esperado
		);

		const { id } = await repetirPedido(base, pedido, AHORA + 100);
		expect((await listarLineasDePedido(base, id)).map((linea) => linea.nombre)).toEqual(esperado);
	});

	it('seis extras propios salen en el orden en que se agregaron', async () => {
		const base = baseNueva();
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		for (let i = 1; i <= 6; i++) {
			await agregarGastoDeReceta(base, receta, `Extra ${i}`, 100 * i);
		}
		const esperado = Array.from({ length: 6 }, (_, i) => `Extra ${i + 1}`);

		expect((await listarGastosDeReceta(base, receta)).map((gasto) => gasto.concepto)).toEqual(
			esperado
		);

		const copia = await duplicarReceta(base, receta, 'Galletas (copia)', AHORA + 100);
		expect((await listarGastosDeReceta(base, copia)).map((gasto) => gasto.concepto)).toEqual(
			esperado
		);
	});

	it('las líneas viejas sin fecha conservan su orden y la nueva va al final', async () => {
		const base = baseNueva();
		const ingredientes = await seisIngredientes(base);
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		await base.lineasDeReceta.bulkAdd(
			ingredientes.slice(0, 3).map((ingredienteId, i) => ({
				id: `zzz-${i + 1}`,
				recetaId: receta,
				ingredienteId,
				cantidad: 100,
				unidad: 'g' as const
			}))
		);
		await agregarLinea(base, receta, ingredientes[3], 200, 'g');

		const lineas = await listarLineas(base, receta);
		expect(lineas.map((linea) => linea.ingredienteId)).toEqual([
			ingredientes[0],
			ingredientes[1],
			ingredientes[2],
			ingredientes[3]
		]);
	});

	it('cambiar la cantidad de la segunda no la mueve', async () => {
		const base = baseNueva();
		const receta = await recetaConSeisLineas(base);
		const antes = await listarLineas(base, receta);

		await cambiarLinea(base, antes[1].id, 250, 'g');

		expect((await listarLineas(base, receta)).map((linea) => linea.id)).toEqual(
			antes.map((linea) => linea.id)
		);

		const pedido = await pedidoConSeisProductos(base);
		const lineasPedido = await listarLineasDePedido(base, pedido);

		await cambiarLineaDePedido(base, lineasPedido[1].id, {
			cantidad: 9,
			precioUnitarioCentavos: 2000
		});

		expect((await listarLineasDePedido(base, pedido)).map((linea) => linea.id)).toEqual(
			lineasPedido.map((linea) => linea.id)
		);
	});

	it('un respaldo conserva el orden y otro sin el dato se importa', async () => {
		const base = baseNueva();
		const receta = await recetaConSeisLineas(base);
		const lineasAntes = await listarLineas(base, receta);
		const esperado = lineasAntes.map((linea) => linea.ingredienteId);
		const archivo = await armarExportacion(base, AHORA + 100);

		expect(archivo.version).toBe(VERSION_EXPORTE);
		expect(archivo.lineasDeReceta.every((linea) => typeof linea.creadoEn === 'number')).toBe(true);
		const leido = leerArchivo(JSON.stringify(archivo));
		expect('archivo' in leido).toBe(true);
		if (!('archivo' in leido)) return;

		const restaurada = baseNueva();
		await aplicarImportacion(restaurada, leido.archivo);
		expect((await listarLineas(restaurada, receta)).map((linea) => linea.ingredienteId)).toEqual(
			esperado
		);

		const sinDato = {
			...leido.archivo,
			lineasDeReceta: leido.archivo.lineasDeReceta.map((linea) => ({
				id: linea.id,
				recetaId: linea.recetaId,
				ingredienteId: linea.ingredienteId,
				cantidad: linea.cantidad,
				unidad: linea.unidad
			}))
		};
		const antigua = baseNueva();
		await aplicarImportacion(antigua, sinDato);
		expect((await listarLineas(antigua, receta)).map((linea) => linea.id)).toEqual(
			[...lineasAntes.map((linea) => linea.id)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
		);
	});
});
