import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import {
	agregarLinea,
	crearIngrediente,
	crearReceta,
	guardarAjustes,
	guardarMedidas,
	guardarPesoDeTaza,
	listarRecetasConPrecio,
	listaDelMercado,
	obtenerAjustes
} from '$lib/datos/consultas';
import { BaseDeDatos } from '../db';
import { MEDIDAS_DE_FABRICA } from '$lib/dominio/medidas';
import { M } from '$lib/mensajes/ui';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-medidas-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('guardar medidas', () => {
	it('cuenta solo la receta que cambia de costo y avisa en singular', async () => {
		const base = baseNueva();
		const leche = await crearIngrediente(base, {
			nombre: 'Leche',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		const harina = await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000,
			gramosPorTaza: 120
		});
		const conTazas = await crearReceta(base, {
			nombre: 'Con tazas',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		const sinTazas = await crearReceta(base, {
			nombre: 'Sin tazas',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, conTazas, leche, 2, 'taza');
		await agregarLinea(base, sinTazas, harina, 200, 'g');

		const medidas = { ...MEDIDAS_DE_FABRICA, tazaMl: 250 };
		await guardarAjustes(base, { medidas });
		const antes = await listarRecetasConPrecio(base);

		const cambios = await guardarMedidas(base, { ...medidas, tazaMl: 300 });

		expect(cambios).toBe(1);
		expect(M.medidas.avisoGuardado(cambios)).toBe(
			'Cambios guardados. Cambia el costo de 1 receta.'
		);
		expect((await obtenerAjustes(base)).medidas?.tazaMl).toBe(300);
		const despues = await listarRecetasConPrecio(base);
		expect(despues.find((receta) => receta.nombre === 'Con tazas')?.precioPiezaCentavos).not.toBe(
			antes.find((receta) => receta.nombre === 'Con tazas')?.precioPiezaCentavos
		);
		expect(despues.find((receta) => receta.nombre === 'Sin tazas')?.precioPiezaCentavos).toBe(
			antes.find((receta) => receta.nombre === 'Sin tazas')?.precioPiezaCentavos
		);
	});

	it('sin tocar nada conserva las medidas de fábrica y no cambia ningún costo', async () => {
		const base = baseNueva();
		expect((await obtenerAjustes(base)).medidas).toEqual(MEDIDAS_DE_FABRICA);
		expect(await guardarMedidas(base, MEDIDAS_DE_FABRICA)).toBe(0);
		expect(M.medidas.avisoGuardado(0)).toBe('Cambios guardados.');
	});
});

describe('guardar el peso de una taza', () => {
	it('cambia las recetas que usan tazas y no las que usan gramos ni mililitros', async () => {
		const base = baseNueva();
		const harina = await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000,
			gramosPorTaza: 120
		});
		const leche = await crearIngrediente(base, {
			nombre: 'Leche',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		const enTazas = await crearReceta(base, {
			nombre: 'En tazas',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		const enGramos = await crearReceta(base, {
			nombre: 'En gramos',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		const enMililitros = await crearReceta(base, {
			nombre: 'En mililitros',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, enTazas, harina, 1, 'taza');
		await agregarLinea(base, enGramos, harina, 120, 'g');
		await agregarLinea(base, enMililitros, leche, 240, 'ml');
		const antes = await listarRecetasConPrecio(base);

		const cambios = await guardarPesoDeTaza(base, harina, 130);

		expect(cambios).toBe(1);
		const despues = await listarRecetasConPrecio(base);
		expect(despues.find((receta) => receta.nombre === 'En tazas')?.gananciaPiezaCc).not.toBe(
			antes.find((receta) => receta.nombre === 'En tazas')?.gananciaPiezaCc
		);
		expect(despues.find((receta) => receta.nombre === 'En gramos')?.gananciaPiezaCc).toBe(
			antes.find((receta) => receta.nombre === 'En gramos')?.gananciaPiezaCc
		);
		expect(despues.find((receta) => receta.nombre === 'En mililitros')?.gananciaPiezaCc).toBe(
			antes.find((receta) => receta.nombre === 'En mililitros')?.gananciaPiezaCc
		);
		expect((await base.ingredientes.get(harina))?.gramosPorTaza).toBe(130);
	});

	it('cuenta la receta que pasa de no tener costo a tenerlo', async () => {
		const base = baseNueva();
		const harina = await crearIngrediente(base, {
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 5000
		});
		const receta = await crearReceta(base, {
			nombre: 'Galletas',
			piezas: 4,
			recargoPorciento: 50,
			preparacion: ''
		});
		await agregarLinea(base, receta, harina, 1, 'taza');
		expect((await listarRecetasConPrecio(base))[0].precioPiezaCentavos).toBeNull();

		expect(await guardarPesoDeTaza(base, harina, 120)).toBe(1);
		expect((await listarRecetasConPrecio(base))[0].precioPiezaCentavos).not.toBeNull();
	});
});

describe('medidas guardadas en la lista del mercado', () => {
	it('pide 500 mililitros para 2 tazas de leche con la taza en 250', async () => {
		const base = baseNueva();
		const leche = await crearIngrediente(base, {
			nombre: 'Leche',
			familia: 'volumen',
			cantidadBase: 1000,
			precioCentavos: 10000
		});
		const receta = await crearReceta(base, {
			nombre: 'Con leche',
			piezas: 4,
			recargoPorciento: null,
			preparacion: ''
		});
		await agregarLinea(base, receta, leche, 2, 'taza');
		await guardarAjustes(base, { medidas: { ...MEDIDAS_DE_FABRICA, tazaMl: 250 } });

		expect(await listaDelMercado(base, [{ recetaId: receta, tandas: 1 }])).toEqual({
			items: [
				{
					ingredienteId: leche,
					nombre: 'Leche',
					familia: 'volumen',
					cantidad: 500,
					costoCc: 500000
				}
			],
			totalCc: 500000,
			faltantes: []
		});
	});
});
