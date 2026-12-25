import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import Dexie, { type Table } from 'dexie';
import { BaseDeDatos } from './db';
import { armarExportacion, aplicarImportacion } from './respaldo';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-esquema-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('esquema de datos', () => {
	it('crea los ajustes por defecto al abrir una base nueva', async () => {
		const base = baseNueva();
		await base.open();

		expect(await base.ajustes.get(1)).toEqual({
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 50,
			sonidos: true,
			recordatorios: { entregas: false, cobros: false, respaldo: false }
		});
	});

	it('conserva identificadores de cadena y los índices decididos', async () => {
		const base = baseNueva();
		await base.open();
		const esquemas = base.tables.map((tabla) => [
			tabla.name,
			tabla.schema.indexes.map((indice) => indice.name)
		]);

		expect(esquemas).toEqual([
			['ingredientes', ['nombre']],
			['cambiosDePrecio', ['ingredienteId']],
			['recetas', []],
			['lineasDeReceta', ['recetaId', 'ingredienteId']],
			['mercancias', []],
			['compras', ['mercanciaId']],
			['gastosDeCompra', ['compraId']],
			['ajustes', []],
			['gastosDeReceta', ['recetaId']],
			['clientes', ['nombre']],
			['pedidos', ['clienteId', 'estado']],
			['lineasDePedido', ['pedidoId']],
			['decoraciones', ['nombre']],
			['decoracionesDeReceta', ['recetaId', 'decoracionId']]
		]);
	});

	it('conserva los datos de la versión 1 al abrir con la versión 2', async () => {
		const nombre = `prueba-migracion-${numero++}`;
		const vieja = new Dexie(nombre) as Dexie & {
			ingredientes: Table<{ id: string; nombre: string }, string>;
			recetas: Table<{ id: string; nombre: string }, string>;
		};
		vieja.version(1).stores({
			ingredientes: 'id,nombre',
			cambiosDePrecio: 'id,ingredienteId',
			recetas: 'id',
			lineasDeReceta: 'id,recetaId,ingredienteId',
			mercancias: 'id',
			compras: 'id,mercanciaId',
			gastosDeCompra: 'id,compraId',
			ajustes: 'id'
		});
		await vieja.table('ingredientes').add({ id: 'harina', nombre: 'Harina' });
		await vieja.table('recetas').add({ id: 'galletas', nombre: 'Galletas' });
		vieja.close();

		const base = new BaseDeDatos(nombre);
		bases.push(base);
		await base.open();
		expect(await base.ingredientes.get('harina')).toMatchObject({ nombre: 'Harina' });
		expect(await base.recetas.get('galletas')).toMatchObject({ nombre: 'Galletas' });
		expect(await base.gastosDeReceta.count()).toBe(0);
	});

	it('conserva los datos de la versión 2 al abrir con la versión 3', async () => {
		const nombre = `prueba-migracion-${numero++}`;
		const vieja = new Dexie(nombre) as Dexie & {
			ingredientes: Table<{ id: string; nombre: string }, string>;
			recetas: Table<{ id: string; nombre: string }, string>;
		};
		vieja.version(2).stores({
			ingredientes: 'id,nombre',
			cambiosDePrecio: 'id,ingredienteId',
			recetas: 'id',
			lineasDeReceta: 'id,recetaId,ingredienteId',
			mercancias: 'id',
			compras: 'id,mercanciaId',
			gastosDeCompra: 'id,compraId',
			gastosDeReceta: 'id,recetaId',
			ajustes: 'id'
		});
		await vieja.table('ingredientes').add({ id: 'harina', nombre: 'Harina' });
		await vieja.table('recetas').add({ id: 'galletas', nombre: 'Galletas' });
		vieja.close();

		const base = new BaseDeDatos(nombre);
		bases.push(base);
		await base.open();
		expect(await base.ingredientes.get('harina')).toMatchObject({ nombre: 'Harina' });
		expect(await base.recetas.get('galletas')).toMatchObject({ nombre: 'Galletas' });
		expect(await base.clientes.count()).toBe(0);
		expect(await base.pedidos.count()).toBe(0);
		expect(await base.lineasDePedido.count()).toBe(0);
	});

	it('conserva los datos de la versión 3 al abrir con la versión 4', async () => {
		const nombre = `prueba-migracion-${numero++}`;
		const vieja = new Dexie(nombre) as Dexie & {
			ingredientes: Table<{ id: string; nombre: string }, string>;
			recetas: Table<{ id: string; nombre: string }, string>;
		};
		vieja.version(3).stores({
			ingredientes: 'id,nombre',
			cambiosDePrecio: 'id,ingredienteId',
			recetas: 'id',
			lineasDeReceta: 'id,recetaId,ingredienteId',
			mercancias: 'id',
			compras: 'id,mercanciaId',
			gastosDeCompra: 'id,compraId',
			gastosDeReceta: 'id,recetaId',
			ajustes: 'id',
			clientes: 'id,nombre',
			pedidos: 'id,clienteId,estado',
			lineasDePedido: 'id,pedidoId'
		});
		await vieja.table('ingredientes').add({ id: 'harina', nombre: 'Harina' });
		await vieja.table('recetas').add({ id: 'galletas', nombre: 'Galletas' });
		vieja.close();

		const base = new BaseDeDatos(nombre);
		bases.push(base);
		await base.open();
		expect(await base.ingredientes.get('harina')).toMatchObject({ nombre: 'Harina' });
		expect(await base.recetas.get('galletas')).toMatchObject({ nombre: 'Galletas' });
		expect(await base.decoraciones.count()).toBe(0);
		expect(await base.decoracionesDeReceta.count()).toBe(0);
	});

	it('convierte los adelantos de la versión 4 al abrir con la versión 5', async () => {
		const nombre = `prueba-migracion-${numero++}`;
		const vieja = new Dexie(nombre) as Dexie & {
			pedidos: Table<{ id: string; adelantoCentavos: number; creadoEn: number }, string>;
		};
		vieja.version(4).stores({
			ingredientes: 'id,nombre',
			cambiosDePrecio: 'id,ingredienteId',
			recetas: 'id',
			lineasDeReceta: 'id,recetaId,ingredienteId',
			mercancias: 'id',
			compras: 'id,mercanciaId',
			gastosDeCompra: 'id,compraId',
			gastosDeReceta: 'id,recetaId',
			ajustes: 'id',
			clientes: 'id,nombre',
			pedidos: 'id,clienteId,estado',
			lineasDePedido: 'id,pedidoId',
			decoraciones: 'id,nombre',
			decoracionesDeReceta: 'id,recetaId,decoracionId'
		});
		await vieja.table('pedidos').bulkAdd([
			{
				id: 'sin',
				clienteId: null,
				fechaEntrega: '',
				adelantoCentavos: 0,
				notas: '',
				estado: 'pendiente',
				creadoEn: 10,
				entregadoEn: null
			},
			{
				id: 'con',
				clienteId: null,
				fechaEntrega: '',
				adelantoCentavos: 10000,
				notas: '',
				estado: 'pendiente',
				creadoEn: 20,
				entregadoEn: null
			}
		]);
		vieja.close();

		const base = new BaseDeDatos(nombre);
		bases.push(base);
		await base.open();
		expect(base.verno).toBe(5);
		const sin = await base.pedidos.get('sin');
		const con = await base.pedidos.get('con');
		expect(sin?.pagos).toEqual([]);
		expect(con?.pagos).toEqual([{ id: 'con-adelanto', montoCentavos: 10000, fecha: 20 }]);
		expect(sin).not.toHaveProperty('adelantoCentavos');
		expect(con).not.toHaveProperty('adelantoCentavos');
		expect(sin).toMatchObject({ horaEntrega: '', lugarEntrega: '', envioCentavos: 0 });
		expect(con).toMatchObject({ horaEntrega: '', lugarEntrega: '', envioCentavos: 0 });
	});

	it('importa un respaldo de la versión 4 y lo vuelve a exportar conservando los saldos', async () => {
		const base = new BaseDeDatos(`prueba-respaldo-${numero++}`);
		bases.push(base);
		const viejo = {
			version: 4,
			fechaExportacion: 1,
			ingredientes: [],
			cambiosDePrecio: [],
			recetas: [],
			lineasDeReceta: [],
			mercancias: [],
			compras: [],
			gastosDeCompra: [],
			gastosDeReceta: [],
			ajustes: [
				{
					id: 1 as const,
					moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
					recargoPorciento: 50,
					sonidos: true
				}
			],
			clientes: [],
			pedidos: [
				{
					id: 'p-4',
					clienteId: null,
					fechaEntrega: '',
					adelantoCentavos: 10000,
					notas: '',
					estado: 'pendiente' as const,
					creadoEn: 77,
					entregadoEn: null
				}
			],
			lineasDePedido: [
				{
					id: 'l-4',
					pedidoId: 'p-4',
					tipo: 'receta' as const,
					refId: 'galletas',
					nombre: 'Galletas',
					cantidad: 2,
					precioUnitarioCentavos: 10000,
					costoUnitarioCc: null,
					creadoEn: 78
				}
			]
		};
		await aplicarImportacion(base, viejo);
		const exportado = await armarExportacion(base, 2);
		expect(exportado.pedidos[0].pagos).toEqual([
			{ id: 'p-4-adelanto', montoCentavos: 10000, fecha: 77 }
		]);
		expect(exportado.pedidos[0]).not.toHaveProperty('adelantoCentavos');
		expect(exportado.pedidos[0]).toMatchObject({
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0
		});
		const antes = 20000 - 10000;
		const despues =
			20000 - exportado.pedidos[0].pagos.reduce((suma, pago) => suma + pago.montoCentavos, 0);
		expect(despues).toBe(antes);
	});
});
