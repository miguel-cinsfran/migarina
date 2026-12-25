import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const dobles = vi.hoisted(() => ({
	esNativa: vi.fn(() => false),
	writeFile: vi.fn(),
	share: vi.fn()
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: dobles.esNativa } }));
vi.mock('@capacitor/filesystem', () => ({
	Directory: { Documents: 'DOCUMENTS' },
	Encoding: { UTF8: 'utf8' },
	Filesystem: { writeFile: dobles.writeFile }
}));
vi.mock('@capacitor/share', () => ({ Share: { share: dobles.share } }));

import { BaseDeDatos } from './db';
import { VERSION_EXPORTE } from './esquema';
import {
	armarExportacion,
	aplicarImportacion,
	guardarArchivo,
	guardarCopiaPrevia,
	leerArchivo,
	nombreDeArchivo
} from './respaldo';

function lineaDePrueba(id: string, costo: number | null) {
	return {
		id,
		pedidoId: 'pedido-1',
		tipo: 'mercancia' as const,
		refId: id,
		nombre: id === 'linea-1' ? 'Galletas' : 'Taza',
		cantidad: 1,
		precioUnitarioCentavos: 500,
		costoUnitarioCc: costo,
		creadoEn: 7
	};
}

beforeEach(() => {
	vi.clearAllMocks();
	dobles.esNativa.mockReturnValue(false);
});

describe('respaldo', () => {
	it('forma el nombre con la fecha del teléfono', () => {
		expect(nombreDeArchivo(new Date(2026, 7, 19, 23, 30).getTime())).toBe(
			'migarina-2026-08-19.json'
		);
	});
	it('recupera todos los datos al importar', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.ingredientes.add({
			id: 'harina',
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 500,
			creadoEn: 0
		});
		await base.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 0
		});
		await base.lineasDeReceta.add({
			id: 'linea',
			recetaId: 'galletas',
			ingredienteId: 'harina',
			cantidad: 100,
			unidad: 'g'
		});
		const archivo = await armarExportacion(base, 0);
		await base.ingredientes.clear();
		await base.recetas.clear();
		await base.lineasDeReceta.clear();
		await aplicarImportacion(base, archivo);
		expect(await base.ingredientes.get('harina')).toBeDefined();
		expect(await base.recetas.get('galletas')).toBeDefined();
		expect(await base.lineasDeReceta.get('linea')).toBeDefined();
		await base.delete();
	});

	it('no toca la base si la versión es nueva o el archivo no valida', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.ingredientes.add({
			id: 'viejo',
			nombre: 'Viejo',
			familia: 'peso',
			cantidadBase: 1,
			precioCentavos: 1,
			creadoEn: 0
		});
		const archivo = await armarExportacion(base, 0);
		await expect(
			aplicarImportacion(base, { ...archivo, version: VERSION_EXPORTE + 1 })
		).rejects.toThrow('versión más nueva');
		await expect(aplicarImportacion(base, { ...archivo, ingredientes: 'no' })).rejects.toThrow(
			'formato válido'
		);
		expect(await base.ingredientes.get('viejo')).toBeDefined();
		await base.delete();
	});

	it('reemplaza los datos que no trae el archivo', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.ingredientes.add({
			id: 'viejo',
			nombre: 'Viejo',
			familia: 'peso',
			cantidadBase: 1,
			precioCentavos: 1,
			creadoEn: 0
		});
		const archivo = await armarExportacion(base, 0);
		archivo.ingredientes = [];
		await aplicarImportacion(base, archivo);
		expect(await base.ingredientes.count()).toBe(0);
		await base.delete();
	});

	it('exporta e importa un recargo con decimales', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: 12.5,
			preparacion: '',
			creadoEn: 0
		});
		await base.ajustes.update(1, { recargoPorciento: 7.5 });
		const archivo = await armarExportacion(base, 0);
		await base.delete();

		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await aplicarImportacion(limpia, archivo);
		expect((await limpia.recetas.get('galletas'))?.recargoPorciento).toBe(12.5);
		expect((await limpia.ajustes.get(1))?.recargoPorciento).toBe(7.5);
		await limpia.delete();
	});

	it('exporta e importa los recordatorios encendidos', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.ajustes.update(1, {
			recordatorios: { entregas: true, cobros: false, respaldo: true }
		});
		const archivo = await armarExportacion(base, 0);
		await base.delete();

		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await aplicarImportacion(limpia, archivo);
		expect((await limpia.ajustes.get(1))?.recordatorios).toEqual({
			entregas: true,
			cobros: false,
			respaldo: true
		});
		await limpia.delete();
	});

	it('rechaza un recargo negativo en el archivo', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		const archivo = await armarExportacion(base, 0);
		await expect(
			aplicarImportacion(base, {
				...archivo,
				ajustes: [{ ...archivo.ajustes[0], recargoPorciento: -1 }]
			})
		).rejects.toThrow('formato válido');
		await base.delete();
	});

	it('exporta e importa los gastos de receta', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 0
		});
		await base.gastosDeReceta.add({
			id: 'pasaje',
			recetaId: 'galletas',
			concepto: 'Pasaje',
			montoCentavos: 2000,
			creadoEn: 10
		});
		await base.gastosDeReceta.add({
			id: 'gas',
			recetaId: 'galletas',
			concepto: 'Gas',
			montoCentavos: 3000,
			creadoEn: 20
		});
		const archivo = await armarExportacion(base, 0);
		await base.delete();

		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await aplicarImportacion(limpia, archivo);
		expect(await limpia.gastosDeReceta.get('pasaje')).toMatchObject({
			recetaId: 'galletas',
			concepto: 'Pasaje',
			montoCentavos: 2000,
			creadoEn: 10
		});
		expect(await limpia.gastosDeReceta.get('gas')).toMatchObject({
			recetaId: 'galletas',
			concepto: 'Gas',
			montoCentavos: 3000,
			creadoEn: 20
		});
		await limpia.delete();
	});

	it('importa un respaldo de version 1 sin gastos de receta', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		const archivo = await armarExportacion(base, 0);
		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await limpia.gastosDeReceta.add({
			id: 'viejo',
			recetaId: 'galletas',
			concepto: 'Pasaje',
			montoCentavos: 2000,
			creadoEn: 10
		});

		await aplicarImportacion(limpia, { ...archivo, version: 1, gastosDeReceta: undefined });

		expect(await limpia.gastosDeReceta.count()).toBe(0);
		await base.delete();
		await limpia.delete();
	});

	it('exporta e importa las decoraciones y sus marcas sin perder nada', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.decoraciones.add({
			id: 'crema',
			nombre: 'Crema',
			precioCentavos: 200,
			creadoEn: 5
		});
		await base.decoraciones.add({
			id: 'cerezos',
			nombre: 'Cerezos',
			precioCentavos: 350,
			creadoEn: 6
		});
		await base.decoracionesDeReceta.add({
			id: 'marca',
			recetaId: 'galletas',
			decoracionId: 'crema'
		});
		const archivo = await armarExportacion(base, 0);
		expect(archivo.version).toBe(5);
		await base.delete();

		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await aplicarImportacion(limpia, archivo);
		const otro = await armarExportacion(limpia, 0);
		expect(otro.decoraciones).toEqual(archivo.decoraciones);
		expect(otro.decoracionesDeReceta).toEqual(archivo.decoracionesDeReceta);
		await limpia.delete();
	});

	it('importa un respaldo de versión 3 sin decoraciones y las deja vacías', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		const archivo = await armarExportacion(base, 0);
		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await limpia.decoraciones.add({
			id: 'vieja',
			nombre: 'Vieja',
			precioCentavos: 100,
			creadoEn: 1
		});
		await limpia.decoracionesDeReceta.add({
			id: 'marca',
			recetaId: 'galletas',
			decoracionId: 'vieja'
		});

		await aplicarImportacion(limpia, {
			...archivo,
			version: 3,
			decoraciones: undefined,
			decoracionesDeReceta: undefined
		});

		expect(await limpia.decoraciones.count()).toBe(0);
		expect(await limpia.decoracionesDeReceta.count()).toBe(0);
		await base.delete();
		await limpia.delete();
	});

	it('exporta e importa una preparación de tres renglones', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		const preparacion = 'Acremar la mantequilla\nAgregar el azúcar\nHornear 12 minutos';
		await base.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion,
			creadoEn: 0
		});
		const archivo = await armarExportacion(base, 0);
		await base.delete();

		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await aplicarImportacion(limpia, archivo);
		expect((await limpia.recetas.get('galletas'))?.preparacion).toBe(preparacion);
		await limpia.delete();
	});

	it('importa una receta sin preparación con texto vacío', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		const archivo = await armarExportacion(base, 0);
		const sinCampo = {
			...archivo,
			recetas: [{ id: 'vieja', nombre: 'Vieja', piezas: 12, recargoPorciento: null, creadoEn: 0 }]
		};
		await aplicarImportacion(base, sinCampo);
		expect((await base.recetas.get('vieja'))?.preparacion).toBe('');
		await base.delete();
	});

	it('exporta e importa clientes, pedidos y líneas, incluso con costo nulo', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.clientes.add({ id: 'alba', nombre: 'Alba', telefono: '123', creadoEn: 5 });
		const pagos = [{ id: 'pago-1', montoCentavos: 20000, fecha: 6 }];
		await base.pedidos.add({
			id: 'pedido-1',
			clienteId: 'alba',
			fechaEntrega: '2026-10-05',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos,
			notas: 'Para el lunes',
			estado: 'pendiente',
			creadoEn: 6,
			entregadoEn: null
		});
		const lineas = [lineaDePrueba('linea-1', 236111), lineaDePrueba('linea-2', null)];
		await base.lineasDePedido.bulkAdd(lineas);
		const archivo = await armarExportacion(base, 0);
		await base.delete();

		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await aplicarImportacion(limpia, { ...archivo, version: 4 });
		expect(await limpia.clientes.get('alba')).toMatchObject({ nombre: 'Alba' });
		expect(await limpia.pedidos.get('pedido-1')).toMatchObject({ estado: 'pendiente', pagos });
		expect(await limpia.lineasDePedido.get('linea-1')).toMatchObject({ costoUnitarioCc: 236111 });
		expect(await limpia.lineasDePedido.get('linea-2')).toMatchObject({ costoUnitarioCc: null });
		expect((await armarExportacion(limpia, 0)).lineasDePedido).toEqual(lineas);
		expect((await armarExportacion(limpia, 0)).pedidos[0].pagos).toEqual(pagos);
		await limpia.delete();
	});
	it('exporta e importa un pedido entregado sin cliente', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.pedidos.add({
			id: 'pedido-2',
			clienteId: null,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: '',
			estado: 'entregado',
			creadoEn: 8,
			entregadoEn: 99
		});
		const archivo = await armarExportacion(base, 0);
		await base.delete();

		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await aplicarImportacion(limpia, archivo);
		expect(await limpia.pedidos.get('pedido-2')).toMatchObject({
			clienteId: null,
			estado: 'entregado',
			entregadoEn: 99
		});
		await limpia.delete();
	});

	it('importa un respaldo de version 2 sin clientes, pedidos ni líneas', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		const archivo = await armarExportacion(base, 0);
		const limpia = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await limpia.clientes.add({ id: 'vieja', nombre: 'Vieja', telefono: '', creadoEn: 1 });
		await limpia.pedidos.add({
			id: 'viejo',
			clienteId: null,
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

		await aplicarImportacion(limpia, {
			...archivo,
			version: 2,
			clientes: undefined,
			pedidos: undefined,
			lineasDePedido: undefined
		});

		expect(await limpia.clientes.count()).toBe(0);
		expect(await limpia.pedidos.count()).toBe(0);
		expect(await limpia.lineasDePedido.count()).toBe(0);
		await base.delete();
		await limpia.delete();
	});

	it('leerArchivo da formato con un texto cortado', () => {
		expect(leerArchivo('{"version": 4, "ingredientes":')).toEqual({ motivo: 'formato' });
	});

	it('leerArchivo da formato con un json ajeno', () => {
		expect(leerArchivo('{"hola": "mundo"}')).toEqual({ motivo: 'formato' });
	});

	it('leerArchivo da versión antes de validar un archivo más nuevo', () => {
		expect(
			leerArchivo(JSON.stringify({ version: VERSION_EXPORTE + 1, campoDesconocido: true }))
		).toEqual({ motivo: 'version' });
	});

	it('leerArchivo devuelve el archivo cuando es válido', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		const archivo = await armarExportacion(base, 0);
		expect(leerArchivo(JSON.stringify(archivo))).toEqual({ archivo });
		await base.delete();
	});

	it('guardarArchivo en el teléfono resuelve documentos si Share rechaza', async () => {
		dobles.esNativa.mockReturnValue(true);
		dobles.writeFile.mockResolvedValue({ uri: 'file:///Documents/respaldo.json' });
		dobles.share.mockRejectedValue(new Error('Share canceled'));
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		const archivo = await armarExportacion(base, 0);

		await expect(guardarArchivo(archivo, 'respaldo.json')).resolves.toBe('documentos');
		expect(dobles.writeFile).toHaveBeenCalledWith({
			path: 'respaldo.json',
			data: JSON.stringify(archivo, null, 2),
			directory: 'DOCUMENTS',
			encoding: 'utf8'
		});
		await base.delete();
	});

	it('guardarArchivo lanza si falla la escritura', async () => {
		dobles.esNativa.mockReturnValue(true);
		dobles.writeFile.mockRejectedValue(new Error('Sin espacio'));
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		const archivo = await armarExportacion(base, 0);

		await expect(guardarArchivo(archivo, 'respaldo.json')).rejects.toThrow('Sin espacio');
		expect(dobles.share).not.toHaveBeenCalled();
		await base.delete();
	});

	it('guardarCopiaPrevia no comparte y escribe en Documentos', async () => {
		dobles.esNativa.mockReturnValue(true);
		dobles.writeFile.mockResolvedValue({ uri: 'file:///Documents/copia.json' });
		dobles.share.mockResolvedValue(undefined);
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.ingredientes.add({
			id: 'harina',
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 500,
			creadoEn: 0
		});

		const nombre = await guardarCopiaPrevia(base, new Date(2026, 11, 20, 18, 30, 45).getTime());

		expect(nombre).toBe('migarina-antes-de-importar-2026-12-20-183045.json');
		expect(dobles.share).not.toHaveBeenCalled();
		expect(dobles.writeFile).toHaveBeenCalledWith(
			expect.objectContaining({ path: nombre, directory: 'DOCUMENTS' })
		);
		await base.delete();
	});

	it('guardarCopiaPrevia no escribe cuando la base está vacía', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await expect(guardarCopiaPrevia(base, 0)).resolves.toBeNull();
		expect(dobles.writeFile).not.toHaveBeenCalled();
		await base.delete();
	});

	it('guardarCopiaPrevia da nombres distintos con un segundo de diferencia', async () => {
		dobles.esNativa.mockReturnValue(true);
		dobles.writeFile.mockResolvedValue({ uri: 'file:///Documents/copia.json' });
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
		await base.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 0
		});
		const momento = new Date(2026, 11, 20, 18, 30, 45).getTime();

		const primero = await guardarCopiaPrevia(base, momento);
		const segundo = await guardarCopiaPrevia(base, momento + 1000);

		expect(primero).toBe('migarina-antes-de-importar-2026-12-20-183045.json');
		expect(segundo).toBe('migarina-antes-de-importar-2026-12-20-183046.json');
		await base.delete();
	});
});
