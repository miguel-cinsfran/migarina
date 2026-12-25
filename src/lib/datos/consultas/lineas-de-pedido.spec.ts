import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { costoDePedidoCc, gananciaDePedidoCc, totalDePedidoCentavos } from '$lib/dominio/pedidos';
import {
	actualizarReceta,
	agregarLinea,
	agregarLineaDePedido,
	anotarPrecio,
	cambiarLineaDePedido,
	copiarPedido,
	crearCliente,
	crearIngrediente,
	crearMercancia,
	crearPedido,
	crearReceta,
	eliminarLineaDePedido,
	eliminarReceta,
	FaltaPrecio,
	listarLineasDePedido,
	listarPedidos,
	marcarEntregado,
	obtenerPedido,
	registrarCompra,
	repetirPedido,
	resumenDeVentasActual,
	volverAPendiente,
	costoDeReceta
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-lineas-${numero++}`);
	bases.push(base);
	return base;
}

async function ingrediente(base: BaseDeDatos, datos: Parameters<typeof crearIngrediente>[1]) {
	return crearIngrediente(base, datos);
}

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

async function mercanciaPlatos(base: BaseDeDatos): Promise<string> {
	const id = await crearMercancia(base, 'Plato', null);
	await registrarCompra(base, id, 10, 1500, [{ concepto: 'Pasaje', montoCentavos: 2000 }], 10);
	return id;
}

async function recetaConPrecio(
	base: BaseDeDatos,
	nombre: string,
	precioIngrediente: number
): Promise<{ receta: string; ingrediente: string }> {
	const ingredienteId = await crearIngrediente(base, {
		nombre: `Harina de ${nombre}`,
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: precioIngrediente
	});
	const receta = await crearReceta(base, {
		nombre,
		piezas: 10,
		recargoPorciento: null,
		preparacion: ''
	});
	await agregarLinea(base, receta, ingredienteId, 1000, 'g');
	return { receta, ingrediente: ingredienteId };
}

async function pedidoNuevo(base: BaseDeDatos): Promise<string> {
	return crearPedido(base, {
		clienteId: null,
		fechaEntrega: '',
		adelantoCentavos: 0,
		notas: ''
	});
}

afterEach(async () => {
	vi.restoreAllMocks();
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('agregar líneas de pedido', () => {
	it('copia nombre, precio y costo de la receta', async () => {
		const base = baseNueva();
		const galletas = await recetaGalletas(base);
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 20000,
			notas: ''
		});

		const { id, sumada } = await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 24
		});

		expect(sumada).toBe(false);
		expect((await base.lineasDePedido.get(id))?.nombre).toBe('Galletas');
		expect(await listarLineasDePedido(base, pedido)).toMatchObject([
			{ nombre: 'Galletas', cantidad: 24, precioUnitarioCentavos: 3550, costoUnitarioCc: 236111 }
		]);
		expect(await listarPedidos(base)).toMatchObject([
			{ totalCentavos: 85200, saldoCentavos: 65200, cantidadLineas: 1 }
		]);
	});

	it('un pedido de 3 platos da total 76.50, costo 51.00 y ganancia 25.50', async () => {
		const base = baseNueva();
		const platos = await mercanciaPlatos(base);
		const pedido = await pedidoNuevo(base);

		await agregarLineaDePedido(base, pedido, { tipo: 'mercancia', refId: platos, cantidad: 3 });

		const [linea] = await listarLineasDePedido(base, pedido);
		expect(linea).toMatchObject({
			nombre: 'Plato',
			precioUnitarioCentavos: 2550,
			costoUnitarioCc: 170000
		});
		const lineas = [{ cantidad: 3, precioUnitarioCentavos: 2550, costoUnitarioCc: 170000 }];
		expect(totalDePedidoCentavos(lineas)).toBe(7650);
		expect(costoDePedidoCc(lineas)).toBe(510000);
		expect(gananciaDePedidoCc(lineas)).toBe(255000);
	});

	it('el precio explícito cambia el precio pero igual copia nombre y costo', async () => {
		const base = baseNueva();
		const galletas = await recetaGalletas(base);
		const pedido = await pedidoNuevo(base);

		await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 2,
			precioUnitarioCentavos: 4000
		});

		expect(await listarLineasDePedido(base, pedido)).toMatchObject([
			{ nombre: 'Galletas', cantidad: 2, precioUnitarioCentavos: 4000, costoUnitarioCc: 236111 }
		]);
	});

	it('agrega una receta o una mercancía sin costo con el precio escrito', async () => {
		const base = baseNueva();
		const sinPiezas = await crearReceta(base, {
			nombre: 'Sin piezas',
			piezas: 0,
			recargoPorciento: null,
			preparacion: ''
		});
		const sinCompras = await crearMercancia(base, 'Taza', null);
		const pedido = await pedidoNuevo(base);

		await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: sinPiezas,
			cantidad: 2,
			precioUnitarioCentavos: 4000
		});
		await agregarLineaDePedido(base, pedido, {
			tipo: 'mercancia',
			refId: sinCompras,
			cantidad: 3,
			precioUnitarioCentavos: 500
		});

		expect(await listarLineasDePedido(base, pedido)).toMatchObject([
			{ nombre: 'Sin piezas', cantidad: 2, precioUnitarioCentavos: 4000, costoUnitarioCc: null },
			{ nombre: 'Taza', cantidad: 3, precioUnitarioCentavos: 500, costoUnitarioCc: null }
		]);
	});

	it('sin precio sugerido y sin precio lanza FaltaPrecio y no agrega nada', async () => {
		const base = baseNueva();
		const sinPiezas = await crearReceta(base, {
			nombre: 'Vacía',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		const sinCompras = await crearMercancia(base, 'Taza', null);
		const pedido = await pedidoNuevo(base);

		await expect(
			agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: sinPiezas, cantidad: 1 })
		).rejects.toBeInstanceOf(FaltaPrecio);
		await expect(
			agregarLineaDePedido(base, pedido, { tipo: 'mercancia', refId: sinCompras, cantidad: 1 })
		).rejects.toBeInstanceOf(FaltaPrecio);
		expect(await listarLineasDePedido(base, pedido)).toEqual([]);
	});

	it('rechaza pedido, receta o mercancía inexistentes y cantidad o precio malos', async () => {
		const base = baseNueva();
		const galletas = await recetaGalletas(base);
		const pedido = await pedidoNuevo(base);

		await expect(
			agregarLineaDePedido(base, 'no-existe', {
				tipo: 'mercancia',
				refId: 'taza',
				cantidad: 1
			})
		).rejects.toThrow('No existe el pedido no-existe');
		await expect(
			agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: 'no-existe', cantidad: 1 })
		).rejects.toThrow('No existe la receta no-existe');
		await expect(
			agregarLineaDePedido(base, pedido, { tipo: 'mercancia', refId: 'no-existe', cantidad: 1 })
		).rejects.toThrow('No existe la mercancía no-existe');
		await expect(
			agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: galletas, cantidad: 0 })
		).rejects.toThrow('cantidad');
		await expect(
			agregarLineaDePedido(base, pedido, {
				tipo: 'receta',
				refId: galletas,
				cantidad: 1,
				precioUnitarioCentavos: -1
			})
		).rejects.toThrow('precio');
		expect(await listarLineasDePedido(base, pedido)).toEqual([]);
	});

	it('suma la cantidad al mismo renglón y abre uno nuevo con otro precio', async () => {
		const base = baseNueva();
		const galletas = await recetaGalletas(base);
		const pedido = await pedidoNuevo(base);

		const primera = await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 10
		});
		const sumada = await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 8
		});
		const otra = await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 2,
			precioUnitarioCentavos: 4000
		});
		await agregarLineaDePedido(base, pedido, {
			tipo: 'receta',
			refId: galletas,
			cantidad: 3,
			precioUnitarioCentavos: 4000
		});

		expect(primera.sumada).toBe(false);
		expect(sumada).toEqual({ id: primera.id, sumada: true });
		expect(otra.sumada).toBe(false);
		expect(otra.id).not.toBe(primera.id);
		const lineas = await listarLineasDePedido(base, pedido);
		expect(lineas).toHaveLength(2);
		expect(lineas).toMatchObject([
			{
				cantidad: 18,
				precioUnitarioCentavos: 3550,
				costoUnitarioCc: 236111
			},
			{
				cantidad: 5,
				precioUnitarioCentavos: 4000,
				costoUnitarioCc: 236111
			}
		]);
		expect(totalDePedidoCentavos(lineas)).toBe(18 * 3550 + 5 * 4000);
	});

	it('la línea no cambia aunque suba la harina o se renombre la receta', async () => {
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
		await agregarLinea(base, receta, harina, 1000, 'g');
		const pedido = await pedidoNuevo(base);
		await agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: receta, cantidad: 1 });

		await anotarPrecio(base, harina, 90000, 1000, 50);
		await actualizarReceta(base, receta, {
			nombre: 'Galletas nuevas',
			piezas: 36,
			preparacion: ''
		});

		const [linea] = await listarLineasDePedido(base, pedido);
		expect((await costoDeReceta(base, receta)).precioPiezaCentavos).not.toBe(
			linea.precioUnitarioCentavos
		);
		expect(await listarLineasDePedido(base, pedido)).toMatchObject([
			{ nombre: 'Galletas', precioUnitarioCentavos: linea.precioUnitarioCentavos }
		]);
		const costoAntes = linea.costoUnitarioCc;
		expect((await costoDeReceta(base, receta)).porPiezaCc).not.toBe(costoAntes);
		expect((await listarLineasDePedido(base, pedido))[0].costoUnitarioCc).toBe(costoAntes);
	});
});

describe('cambiar y borrar líneas', () => {
	it('cambia cantidad y precio de una vez y rechaza valores malos', async () => {
		const base = baseNueva();
		const galletas = await recetaGalletas(base);
		const pedido = await pedidoNuevo(base);
		const linea = (
			await agregarLineaDePedido(base, pedido, {
				tipo: 'receta',
				refId: galletas,
				cantidad: 1
			})
		).id;

		await cambiarLineaDePedido(base, linea, { cantidad: 5, precioUnitarioCentavos: 4000 });
		expect(await base.lineasDePedido.get(linea)).toMatchObject({
			precioUnitarioCentavos: 4000,
			cantidad: 5
		});
		await expect(
			cambiarLineaDePedido(base, 'no-existe', { cantidad: 1, precioUnitarioCentavos: 1 })
		).rejects.toThrow('No existe la línea no-existe');
		await expect(
			cambiarLineaDePedido(base, linea, { cantidad: 0, precioUnitarioCentavos: 1 })
		).rejects.toThrow('cantidad');
		await expect(
			cambiarLineaDePedido(base, linea, { cantidad: 1, precioUnitarioCentavos: -1 })
		).rejects.toThrow('precio');
		expect(
			await eliminarLineaDePedido(base, linea).then(() => base.lineasDePedido.get(linea))
		).toBeUndefined();
	});
});

describe('estado y cobro del pedido', () => {
	it('marcarEntregado y volverAPendiente cambian el estado', async () => {
		const base = baseNueva();
		const pedido = await pedidoNuevo(base);
		const galletas = await recetaGalletas(base);
		await agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: galletas, cantidad: 1 });

		await marcarEntregado(base, pedido, 77);
		expect(await obtenerPedido(base, pedido)).toMatchObject({
			estado: 'entregado',
			entregadoEn: 77
		});
		await volverAPendiente(base, pedido);
		expect(await obtenerPedido(base, pedido)).toMatchObject({
			estado: 'pendiente',
			entregadoEn: null
		});
		await expect(marcarEntregado(base, 'no-existe', 1)).rejects.toThrow(
			'No existe el pedido no-existe'
		);
		await expect(volverAPendiente(base, 'no-existe')).rejects.toThrow(
			'No existe el pedido no-existe'
		);
	});

	it('entregar sin líneas no entrega y el pedido sigue pendiente', async () => {
		const base = baseNueva();
		const pedido = await pedidoNuevo(base);

		await expect(marcarEntregado(base, pedido, 77)).rejects.toThrow('no tiene productos');
		expect(await obtenerPedido(base, pedido)).toMatchObject({
			estado: 'pendiente',
			entregadoEn: null
		});
	});

	it('entregar sin cobrarSaldo deja los pagos igual', async () => {
		const base = baseNueva();
		const galletas = await recetaGalletas(base);
		const pedido = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 20000,
			notas: ''
		});
		await agregarLineaDePedido(base, pedido, { tipo: 'receta', refId: galletas, cantidad: 24 });

		await marcarEntregado(base, pedido, 77);

		expect(await obtenerPedido(base, pedido)).toMatchObject({
			estado: 'entregado',
			pagos: [expect.objectContaining({ montoCentavos: 20000 })]
		});
		const [listado] = await listarPedidos(base);
		expect(listado.saldoCentavos).toBe(65200);
	});

	it('resumenDeVentasActual separa semana y mes con fechas conocidas', async () => {
		const base = baseNueva();
		const platos = await mercanciaPlatos(base);
		async function pedidoEntregado(fecha: Date): Promise<string> {
			const id = await pedidoNuevo(base);
			await agregarLineaDePedido(base, id, { tipo: 'mercancia', refId: platos, cantidad: 3 });
			await marcarEntregado(base, id, fecha.getTime());
			return id;
		}
		await pedidoEntregado(new Date(2026, 8, 28, 12));
		await pedidoEntregado(new Date(2026, 8, 27, 12));
		await pedidoEntregado(new Date(2026, 9, 4, 23, 0));
		const pendiente = await pedidoNuevo(base);
		await agregarLineaDePedido(base, pendiente, { tipo: 'mercancia', refId: platos, cantidad: 3 });

		const ahora = new Date(2026, 9, 1, 12);
		const resumen = await resumenDeVentasActual(base, ahora);
		expect(resumen.semana).toMatchObject({
			pedidos: 2,
			cobradoCentavos: 15300,
			costoCc: 1020000,
			gananciaCc: 510000,
			sinCosto: 0
		});
		expect(resumen.mes).toMatchObject({
			pedidos: 1,
			cobradoCentavos: 7650,
			costoCc: 510000,
			gananciaCc: 255000,
			sinCosto: 0
		});
		expect(resumen.semana.desde).toBe(new Date(2026, 8, 28, 0, 0, 0, 0).getTime());
		expect(resumen.mes.desde).toBe(new Date(2026, 9, 1, 0, 0, 0, 0).getTime());
	});
});

describe('repetirPedido', () => {
	it('copia el lugar y el envío y deja la hora vacía como la fecha', async () => {
		const base = baseNueva();
		const original = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-28',
			horaEntrega: '15:30',
			lugarEntrega: 'Mercado Central',
			envioCentavos: 4000,
			adelantoCentavos: 0,
			notas: ''
		});
		const { id } = await repetirPedido(base, original, 1700000000000);
		expect(await obtenerPedido(base, id)).toMatchObject({
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: 'Mercado Central',
			envioCentavos: 4000
		});
	});

	it('repite cliente, notas y productos en un pedido pendiente sin fecha ni adelanto', async () => {
		const base = baseNueva();
		const cliente = await crearCliente(base, { nombre: 'Vecina', telefono: '' });
		const { receta } = await recetaConPrecio(base, 'Galletas', 10000);
		const original = await crearPedido(base, {
			clienteId: cliente,
			fechaEntrega: '2026-12-28',
			adelantoCentavos: 500,
			notas: 'Sin azúcar'
		});
		await agregarLineaDePedido(base, original, {
			tipo: 'receta',
			refId: receta,
			cantidad: 3
		});
		const antes = await obtenerPedido(base, original);
		const lineasAntes = await listarLineasDePedido(base, original);

		const { id, omitidas } = await repetirPedido(base, original, 1700000000000);

		expect(omitidas).toEqual([]);
		expect(id).not.toBe(original);
		expect(await obtenerPedido(base, id)).toEqual({
			id,
			clienteId: cliente,
			fechaEntrega: '',
			horaEntrega: '',
			lugarEntrega: '',
			envioCentavos: 0,
			pagos: [],
			notas: 'Sin azúcar',
			estado: 'pendiente',
			creadoEn: 1700000000000,
			entregadoEn: null
		});
		const lineasNuevas = await listarLineasDePedido(base, id);
		expect(
			lineasNuevas.map((linea) => ({
				tipo: linea.tipo,
				refId: linea.refId,
				nombre: linea.nombre,
				cantidad: linea.cantidad,
				precioUnitarioCentavos: linea.precioUnitarioCentavos
			}))
		).toEqual(
			lineasAntes.map((linea) => ({
				tipo: linea.tipo,
				refId: linea.refId,
				nombre: linea.nombre,
				cantidad: linea.cantidad,
				precioUnitarioCentavos: linea.precioUnitarioCentavos
			}))
		);
		expect(await obtenerPedido(base, original)).toEqual(antes);
		expect(await listarLineasDePedido(base, original)).toEqual(lineasAntes);
	});

	it('toma el precio sugerido de hoy y deja al original con el precio de antes', async () => {
		const base = baseNueva();
		const { receta, ingrediente: ing } = await recetaConPrecio(base, 'Galletas', 10000);
		const precioAntes = (await costoDeReceta(base, receta)).precioPiezaCentavos!;
		const original = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await agregarLineaDePedido(base, original, {
			tipo: 'receta',
			refId: receta,
			cantidad: 2,
			precioUnitarioCentavos: 999
		});

		await anotarPrecio(base, ing, 20000, 1000);
		const precioHoy = (await costoDeReceta(base, receta)).precioPiezaCentavos!;
		expect(precioHoy).toBeGreaterThan(precioAntes);

		const { id, omitidas } = await repetirPedido(base, original);

		expect(omitidas).toEqual([]);
		expect((await listarLineasDePedido(base, original))[0].precioUnitarioCentavos).toBe(999);
		expect((await listarLineasDePedido(base, id))[0].precioUnitarioCentavos).toBe(precioHoy);
	});

	it('conserva los productos sin precio calculado con el precio que tenían', async () => {
		const base = baseNueva();
		const sinPiezas = await crearReceta(base, {
			nombre: 'Sin piezas',
			piezas: 0,
			recargoPorciento: null,
			preparacion: ''
		});
		const original = await pedidoNuevo(base);
		await agregarLineaDePedido(base, original, {
			tipo: 'receta',
			refId: sinPiezas,
			cantidad: 2,
			precioUnitarioCentavos: 4500
		});

		const { id, omitidas } = await repetirPedido(base, original);

		expect(omitidas).toEqual([]);
		expect(await listarLineasDePedido(base, id)).toMatchObject([
			{ nombre: 'Sin piezas', cantidad: 2, precioUnitarioCentavos: 4500, costoUnitarioCc: null }
		]);
	});

	it('salta las líneas sin producto y devuelve sus nombres en omitidas', async () => {
		const base = baseNueva();
		const { receta: pan } = await recetaConPrecio(base, 'Pan', 10000);
		const { receta: galletas } = await recetaConPrecio(base, 'Galletas', 10000);
		const original = await pedidoNuevo(base);
		await agregarLineaDePedido(base, original, { tipo: 'receta', refId: pan, cantidad: 2 });
		await agregarLineaDePedido(base, original, { tipo: 'receta', refId: galletas, cantidad: 4 });
		await eliminarReceta(base, pan);

		const { id, omitidas } = await repetirPedido(base, original);

		expect(omitidas).toEqual(['Pan']);
		expect(
			(await listarLineasDePedido(base, id)).map((linea) => [linea.nombre, linea.cantidad])
		).toEqual([['Galletas', 4]]);
		expect((await listarLineasDePedido(base, original)).map((linea) => linea.nombre)).toEqual([
			'Pan',
			'Galletas'
		]);
	});

	it('deja el cliente en null si ese cliente ya no existe', async () => {
		const base = baseNueva();
		const cliente = await crearCliente(base, { nombre: 'Vecina', telefono: '' });
		const original = await crearPedido(base, {
			clienteId: cliente,
			fechaEntrega: '',
			adelantoCentavos: 0,
			notas: ''
		});
		await base.clientes.delete(cliente);

		const { id } = await repetirPedido(base, original);

		expect((await obtenerPedido(base, id))?.clienteId).toBeNull();
	});

	it('lanza si el pedido original no existe', async () => {
		await expect(repetirPedido(baseNueva(), 'inexistente')).rejects.toThrow();
	});

	it('copiarPedido recibe la fecha, la hora y la repetición del siguiente', async () => {
		const base = baseNueva();
		const { receta } = await recetaConPrecio(base, 'Galletas', 10000);
		const original = await crearPedido(base, {
			clienteId: null,
			fechaEntrega: '2026-12-25',
			horaEntrega: '15:30',
			lugarEntrega: 'Mercado Central',
			envioCentavos: 4000,
			adelantoCentavos: 500,
			notas: 'Sin azúcar',
			repiteCada: 1
		});
		await agregarLineaDePedido(base, original, { tipo: 'receta', refId: receta, cantidad: 3 });

		const { id } = await copiarPedido(base, original, 1700000000000, {
			fechaEntrega: '2027-01-01',
			horaEntrega: '15:30',
			repiteCada: 1
		});

		expect(await obtenerPedido(base, id)).toEqual({
			id,
			clienteId: null,
			fechaEntrega: '2027-01-01',
			horaEntrega: '15:30',
			lugarEntrega: 'Mercado Central',
			envioCentavos: 4000,
			pagos: [],
			notas: 'Sin azúcar',
			estado: 'pendiente',
			creadoEn: 1700000000000,
			entregadoEn: null,
			repiteCada: 1
		});
		expect(await listarLineasDePedido(base, id)).toMatchObject([
			{ nombre: 'Galletas', cantidad: 3 }
		]);
	});

	it('no deja un pedido a medias si algo inesperado falla', async () => {
		const base = baseNueva();
		const original = await pedidoNuevo(base);
		vi.spyOn(base.lineasDePedido, 'where').mockImplementationOnce(() => {
			throw new Error('Fallo inesperado');
		});

		await expect(repetirPedido(base, original)).rejects.toThrow('Fallo inesperado');
		expect(await base.pedidos.count()).toBe(1);
	});
});
