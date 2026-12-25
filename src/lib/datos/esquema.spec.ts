import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { BaseDeDatos } from './db';
import { EsquemaExportacion, VERSION_EXPORTE } from './esquema';
import { aplicarImportacion, armarExportacion } from './respaldo';

const base = {
	version: 1,
	fechaExportacion: 0,
	ingredientes: [
		{
			id: 'harina',
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 500,
			creadoEn: 0
		}
	],
	cambiosDePrecio: [],
	recetas: [],
	lineasDeReceta: [],
	mercancias: [],
	compras: [],
	gastosDeCompra: [],
	ajustes: [
		{
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 50,
			sonidos: true
		}
	]
};

describe('EsquemaExportacion', () => {
	it('acepta un objeto bien armado', () => {
		expect(EsquemaExportacion.safeParse(base).success).toBe(true);
	});

	it('conserva activados los sonidos de un respaldo antiguo', () => {
		const resultado = EsquemaExportacion.parse(base);
		expect(resultado.ajustes[0].sonidos).toBe(true);
	});

	it('lee los recordatorios apagados de un respaldo antiguo', () => {
		const resultado = EsquemaExportacion.parse(base);
		expect(resultado.ajustes[0].recordatorios).toEqual({
			entregas: false,
			cobros: false,
			respaldo: false
		});
	});

	it('rechaza un identificador vacío', () => {
		expect(
			EsquemaExportacion.safeParse({ ...base, ingredientes: [{ ...base.ingredientes[0], id: '' }] })
				.success
		).toBe(false);
	});

	it('rechaza montos con decimales', () => {
		expect(
			EsquemaExportacion.safeParse({
				...base,
				ingredientes: [{ ...base.ingredientes[0], precioCentavos: 1.5 }]
			}).success
		).toBe(false);
	});

	it('rechaza una unidad inventada', () => {
		const receta = {
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			creadoEn: 0
		};
		const linea = {
			id: 'linea',
			recetaId: 'galletas',
			ingredienteId: 'harina',
			cantidad: 1,
			unidad: 'puñado'
		};
		expect(
			EsquemaExportacion.safeParse({ ...base, recetas: [receta], lineasDeReceta: [linea] }).success
		).toBe(false);
	});

	it('acepta clientes, pedidos y líneas bien armados', () => {
		const resultado = EsquemaExportacion.safeParse({
			...base,
			version: 3,
			clientes: [{ id: 'alba', nombre: 'Alba', telefono: '123', creadoEn: 5 }],
			pedidos: [
				{
					id: 'pedido-1',
					clienteId: 'alba',
					fechaEntrega: '2026-10-05',
					adelantoCentavos: 20000,
					notas: 'Para el lunes',
					estado: 'pendiente',
					creadoEn: 6,
					entregadoEn: null
				}
			],
			lineasDePedido: [
				{
					id: 'linea-1',
					pedidoId: 'pedido-1',
					tipo: 'receta',
					refId: 'galletas',
					nombre: 'Galletas',
					cantidad: 24,
					precioUnitarioCentavos: 3550,
					costoUnitarioCc: 236111,
					creadoEn: 7
				},
				{
					id: 'linea-2',
					pedidoId: 'pedido-1',
					tipo: 'mercancia',
					refId: 'taza',
					nombre: 'Taza',
					cantidad: 1,
					precioUnitarioCentavos: 500,
					costoUnitarioCc: null,
					creadoEn: 8
				}
			]
		});
		expect(resultado.success).toBe(true);
		expect(resultado.success && resultado.data.lineasDePedido[1].costoUnitarioCc).toBeNull();
		expect(resultado.success && resultado.data.pedidos[0].pagos).toEqual([
			{ id: 'pedido-1-adelanto', montoCentavos: 20000, fecha: 6 }
		]);
	});

	it('lee un respaldo sin esas tablas con arreglos vacíos', () => {
		const resultado = EsquemaExportacion.parse({ ...base, version: 2 });
		expect(resultado.clientes).toEqual([]);
		expect(resultado.pedidos).toEqual([]);
		expect(resultado.lineasDePedido).toEqual([]);
	});

	it('acepta decoraciones y marcas bien armadas', () => {
		const resultado = EsquemaExportacion.parse({
			...base,
			version: 4,
			decoraciones: [{ id: 'crema', nombre: 'Crema', precioCentavos: 200, creadoEn: 5 }],
			decoracionesDeReceta: [{ id: 'marca', recetaId: 'galletas', decoracionId: 'crema' }]
		});
		expect(resultado.decoraciones[0]).toMatchObject({ nombre: 'Crema', precioCentavos: 200 });
		expect(resultado.decoracionesDeReceta[0]).toMatchObject({
			recetaId: 'galletas',
			decoracionId: 'crema'
		});
	});

	it('lee un respaldo de versión 3 sin decoraciones con arreglos vacíos', () => {
		const resultado = EsquemaExportacion.parse({ ...base, version: 3 });
		expect(resultado.decoraciones).toEqual([]);
		expect(resultado.decoracionesDeReceta).toEqual([]);
	});

	it('acepta un respaldo con cotización y otro con null sin conservar el campo', () => {
		for (const cotizacion of [{ porDolar: 18.5, fecha: 0 }, null]) {
			const resultado = EsquemaExportacion.parse({
				...base,
				ajustes: [{ ...base.ajustes[0], cotizacion }]
			});
			expect(resultado.ajustes[0]).not.toHaveProperty('cotizacion');
		}
	});

	it('convierte un pedido con adelanto y conserva el que ya trae pagos', () => {
		const resultado = EsquemaExportacion.parse({
			...base,
			version: 4,
			pedidos: [
				{
					id: 'viejo',
					clienteId: null,
					fechaEntrega: '',
					adelantoCentavos: 10000,
					notas: '',
					estado: 'pendiente',
					creadoEn: 6,
					entregadoEn: null
				},
				{
					id: 'nuevo',
					clienteId: null,
					fechaEntrega: '',
					pagos: [{ id: 'pago-1', montoCentavos: 5000, fecha: 7 }],
					notas: '',
					estado: 'entregado',
					creadoEn: 6,
					entregadoEn: 8
				}
			]
		});
		expect(resultado.pedidos[0].pagos).toEqual([
			{ id: 'viejo-adelanto', montoCentavos: 10000, fecha: 6 }
		]);
		expect(resultado.pedidos[0]).not.toHaveProperty('adelantoCentavos');
		expect(resultado.pedidos[1].pagos).toEqual([{ id: 'pago-1', montoCentavos: 5000, fecha: 7 }]);
	});

	it('acepta el trabajo en los ajustes y los minutos en una receta sin subir la versión', () => {
		const resultado = EsquemaExportacion.parse({
			...base,
			version: VERSION_EXPORTE,
			ajustes: [
				{
					...base.ajustes[0],
					trabajo: {
						porHoraCentavos: 6000,
						gastosDelMesCentavos: 60000,
						horasDelMes: 60
					}
				}
			],
			recetas: [
				{
					id: 'galletas',
					nombre: 'Galletas',
					piezas: 36,
					recargoPorciento: null,
					minutosDeTrabajo: 90,
					creadoEn: 0
				}
			]
		});
		expect(resultado.version).toBe(5);
		expect(resultado.ajustes[0].trabajo).toEqual({
			porHoraCentavos: 6000,
			gastosDelMesCentavos: 60000,
			horasDelMes: 60
		});
		expect(resultado.recetas[0].minutosDeTrabajo).toBe(90);
	});

	it('guarda y recupera los dos datos nuevos en un respaldo completo', async () => {
		const nombre = `prueba-esquema-trabajo-${crypto.randomUUID()}`;
		const origen = new BaseDeDatos(nombre);
		const destino = new BaseDeDatos(`${nombre}-copia`);
		await origen.ajustes.put({
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 50,
			sonidos: true,
			trabajo: { porHoraCentavos: 6000, gastosDelMesCentavos: 60000, horasDelMes: 60 }
		});
		await origen.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: null,
			preparacion: '',
			minutosDeTrabajo: 90,
			creadoEn: 1
		});

		const exportacion = await armarExportacion(origen, 0);
		await aplicarImportacion(destino, exportacion);

		expect((await destino.ajustes.get(1))?.trabajo).toEqual({
			porHoraCentavos: 6000,
			gastosDelMesCentavos: 60000,
			horasDelMes: 60
		});
		expect((await destino.recetas.get('galletas'))?.minutosDeTrabajo).toBe(90);
		await origen.delete();
		await destino.delete();
	});

	it('importa igual un respaldo anterior sin trabajo ni minutos', () => {
		const resultado = EsquemaExportacion.parse({ ...base, version: 4 });
		expect(resultado.ajustes[0].trabajo).toBeUndefined();
		expect(resultado.recetas).toEqual([]);
	});

	it('completa hora, lugar y envío ausentes y valida el formato de la hora', () => {
		const pedidoViejo = {
			id: 'viejo',
			clienteId: null,
			fechaEntrega: '',
			pagos: [],
			notas: '',
			estado: 'pendiente',
			creadoEn: 6,
			entregadoEn: null
		};
		const resultado = EsquemaExportacion.parse({ ...base, version: 4, pedidos: [pedidoViejo] });
		expect(resultado.pedidos[0]).toMatchObject({
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0
		});

		const conHora = EsquemaExportacion.parse({
			...base,
			version: 5,
			pedidos: [
				{
					...pedidoViejo,
					fechaEntrega: '2026-12-26',
					horaEntrega: '15:30',
					lugarEntrega: 'Mercado Central',
					envioCentavos: 4000
				},
				{ ...pedidoViejo, id: 'sin-fecha', horaEntrega: '15:30' }
			]
		});
		expect(conHora.pedidos[0]).toMatchObject({
			horaEntrega: '15:30',
			lugarEntrega: 'Mercado Central',
			envioCentavos: 4000
		});
		expect(conHora.pedidos[1].horaEntrega).toBe('');
		expect(
			EsquemaExportacion.safeParse({
				...base,
				version: 5,
				pedidos: [{ ...pedidoViejo, horaEntrega: '3:30 pm' }]
			}).success
		).toBe(false);
	});

	it('conserva el precio fijo y el recargo propio en recetas y mercancías del respaldo', async () => {
		const nombre = `prueba-esquema-precio-${crypto.randomUUID()}`;
		const origen = new BaseDeDatos(nombre);
		const destino = new BaseDeDatos(`${nombre}-copia`);
		await origen.recetas.add({
			id: 'galletas',
			nombre: 'Galletas',
			piezas: 36,
			recargoPorciento: 60,
			precioFijoCentavos: 3500,
			preparacion: '',
			creadoEn: 1
		});
		await origen.mercancias.add({
			id: 'platos',
			nombre: 'Platos',
			recargoPorciento: 40,
			precioFijoCentavos: 2500,
			creadoEn: 2
		});

		const exportacion = await armarExportacion(origen, 0);
		expect(exportacion.version).toBe(VERSION_EXPORTE);
		await aplicarImportacion(destino, exportacion);

		expect(await destino.recetas.get('galletas')).toMatchObject({
			recargoPorciento: 60,
			precioFijoCentavos: 3500
		});
		expect(await destino.mercancias.get('platos')).toMatchObject({
			recargoPorciento: 40,
			precioFijoCentavos: 2500
		});
		await origen.delete();
		await destino.delete();
	});

	it('rechaza un precio fijo que no sea entero positivo', () => {
		expect(
			EsquemaExportacion.safeParse({
				...base,
				version: VERSION_EXPORTE,
				recetas: [
					{
						id: 'galletas',
						nombre: 'Galletas',
						piezas: 36,
						recargoPorciento: null,
						precioFijoCentavos: 0,
						creadoEn: 0
					}
				]
			}).success
		).toBe(false);
		expect(
			EsquemaExportacion.safeParse({
				...base,
				version: VERSION_EXPORTE,
				mercancias: [
					{
						id: 'platos',
						nombre: 'Platos',
						recargoPorciento: null,
						precioFijoCentavos: 12.5,
						creadoEn: 0
					}
				]
			}).success
		).toBe(false);
	});

	it('acepta un gasto de receta sin modo y uno por pieza', () => {
		const gastos = [
			{ id: 'gas', recetaId: 'galletas', concepto: 'Gas', montoCentavos: 2000, creadoEn: 1 },
			{
				id: 'bolsita',
				recetaId: 'galletas',
				concepto: 'Bolsita',
				montoCentavos: 300,
				cada: 'pieza',
				creadoEn: 2
			}
		];
		const resultado = EsquemaExportacion.parse({ ...base, gastosDeReceta: gastos });
		expect(resultado.gastosDeReceta[0]).toMatchObject({ concepto: 'Gas', montoCentavos: 2000 });
		expect(resultado.gastosDeReceta[1]).toMatchObject({ concepto: 'Bolsita', cada: 'pieza' });
	});

	it('conserva la hora, los días y el sonido elegidos sin subir la versión', () => {
		const recordatorios = {
			entregas: true,
			cobros: true,
			respaldo: true,
			horaEntregas: '08:30',
			diasEntregas: 'antes',
			horaCobros: '18:00',
			diaCobros: 5,
			horaRespaldo: '15:30',
			sonido: 'cerca'
		};
		const resultado = EsquemaExportacion.parse({
			...base,
			version: VERSION_EXPORTE,
			ajustes: [{ ...base.ajustes[0], recordatorios }]
		});
		expect(resultado.version).toBe(5);
		expect(resultado.ajustes[0].recordatorios).toEqual(recordatorios);
	});

	it('rechaza horas, días y sonidos inválidos en los recordatorios', () => {
		const recordatorios = { entregas: true, cobros: false, respaldo: false };
		const invalidos = [
			{ horaEntregas: '3:30 pm' },
			{ horaCobros: '24:00' },
			{ horaRespaldo: '9:00' },
			{ diasEntregas: 'todos' },
			{ diaCobros: 7 },
			{ diaCobros: -1 },
			{ diaCobros: 1.5 },
			{ sonido: 'otro' }
		];
		for (const invalido of invalidos) {
			expect(
				EsquemaExportacion.safeParse({
					...base,
					ajustes: [{ ...base.ajustes[0], recordatorios: { ...recordatorios, ...invalido } }]
				}).success,
				JSON.stringify(invalido)
			).toBe(false);
		}
	});

	it('conserva el negocio y el país del cliente en un respaldo sin subir la versión', async () => {
		const nombre = `prueba-esquema-negocio-${crypto.randomUUID()}`;
		const origen = new BaseDeDatos(nombre);
		const destino = new BaseDeDatos(`${nombre}-copia`);
		const negocio = {
			nombre: 'Dulces Abril',
			comoPagar: 'Transferencia',
			pais: 'PY' as const,
			otrosPaises: true
		};
		await origen.ajustes.put({
			id: 1,
			moneda: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
			recargoPorciento: 50,
			sonidos: true,
			negocio
		});
		await origen.clientes.add({
			id: 'ana',
			nombre: 'Ana',
			telefono: '900000001',
			pais: 'PY',
			creadoEn: 1
		});

		const exportacion = await armarExportacion(origen, 0);
		expect(exportacion.version).toBe(VERSION_EXPORTE);
		expect(exportacion.ajustes[0].negocio).toEqual(negocio);
		expect(exportacion.clientes[0].pais).toBe('PY');
		await aplicarImportacion(destino, exportacion);

		expect((await destino.ajustes.get(1))?.negocio).toEqual(negocio);
		expect((await destino.clientes.get('ana'))?.pais).toBe('PY');
		await origen.delete();
		await destino.delete();
	});

	it('abre igual un respaldo anterior sin negocio ni país en el cliente', () => {
		const resultado = EsquemaExportacion.parse({
			...base,
			version: 5,
			clientes: [{ id: 'ana', nombre: 'Ana', telefono: '55 0000 0001', creadoEn: 1 }]
		});
		expect(resultado.ajustes[0].negocio).toBeUndefined();
		expect(resultado.clientes[0].pais).toBeUndefined();
	});
});
