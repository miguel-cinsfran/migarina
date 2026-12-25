import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { BaseDeDatos } from '../db';
import {
	actualizarCliente,
	actualizarDecoracion,
	actualizarMercancia,
	actualizarReceta,
	crearCliente,
	crearDecoracion,
	crearIngrediente,
	crearMercancia,
	crearReceta,
	duplicarReceta,
	listarIngredientes,
	obtenerReceta,
	renombrarIngrediente
} from './index';
import { idNuevo, NombreRepetido } from './comun';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-nombres-${numero++}`);
	bases.push(base);
	return base;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

type Caso = {
	entidad: string;
	crear: (base: BaseDeDatos, nombre: string) => Promise<string>;
	editar: (base: BaseDeDatos, id: string, nombre: string) => Promise<void>;
	leerNombre: (base: BaseDeDatos, id: string) => Promise<string | undefined>;
	insertarRepetido: (base: BaseDeDatos) => Promise<unknown>;
};

const casos: Caso[] = [
	{
		entidad: 'clientes',
		crear: (base, nombre) => crearCliente(base, { nombre, telefono: '' }),
		editar: (base, id, nombre) => actualizarCliente(base, id, { nombre, telefono: '' }),
		leerNombre: async (base, id) => (await base.clientes.get(id))?.nombre,
		insertarRepetido: (base) =>
			base.clientes.add({ id: idNuevo(), nombre: 'Harina', telefono: '', creadoEn: 1 })
	},
	{
		entidad: 'ingredientes',
		crear: (base, nombre) =>
			crearIngrediente(base, {
				nombre,
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 10000
			}),
		editar: (base, id, nombre) => renombrarIngrediente(base, id, nombre),
		leerNombre: async (base, id) => (await base.ingredientes.get(id))?.nombre,
		insertarRepetido: (base) =>
			base.ingredientes.add({
				id: idNuevo(),
				nombre: 'Harina',
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 10000,
				creadoEn: 1
			})
	},
	{
		entidad: 'recetas',
		crear: (base, nombre) =>
			crearReceta(base, { nombre, piezas: 12, recargoPorciento: null, preparacion: '' }),
		editar: (base, id, nombre) =>
			actualizarReceta(base, id, { nombre, piezas: 12, preparacion: '' }),
		leerNombre: async (base, id) => (await base.recetas.get(id))?.nombre,
		insertarRepetido: (base) =>
			base.recetas.add({
				id: idNuevo(),
				nombre: 'Harina',
				piezas: 12,
				recargoPorciento: null,
				preparacion: '',
				creadoEn: 1
			})
	},
	{
		entidad: 'mercancías',
		crear: (base, nombre) => crearMercancia(base, nombre, null),
		editar: (base, id, nombre) => actualizarMercancia(base, id, { nombre }),
		leerNombre: async (base, id) => (await base.mercancias.get(id))?.nombre,
		insertarRepetido: (base) =>
			base.mercancias.add({ id: idNuevo(), nombre: 'Harina', recargoPorciento: null, creadoEn: 1 })
	},
	{
		entidad: 'decoraciones',
		crear: (base, nombre) => crearDecoracion(base, { nombre, precioCentavos: 2500 }),
		editar: (base, id, nombre) => actualizarDecoracion(base, id, { nombre, precioCentavos: 2500 }),
		leerNombre: async (base, id) => (await base.decoraciones.get(id))?.nombre,
		insertarRepetido: (base) =>
			base.decoraciones.add({ id: idNuevo(), nombre: 'Harina', precioCentavos: 2500, creadoEn: 1 })
	}
];

describe('nombres únicos', () => {
	it.each(casos)('en $entidad rechaza crear un nombre repetido', async ({ crear }) => {
		const base = baseNueva();
		await crear(base, 'Ácido cítrico');
		await expect(crear(base, 'Ácido cítrico')).rejects.toBeInstanceOf(NombreRepetido);
		await expect(crear(base, 'ácido CÍTRICO')).rejects.toBeInstanceOf(NombreRepetido);
		await expect(crear(base, 'Acido   citrico')).rejects.toBeInstanceOf(NombreRepetido);
	});

	it.each(casos)(
		'en $entidad editar conservando el nombre funciona aunque haya otro igual, y cambiarlo al de otro falla',
		async ({ crear, editar, insertarRepetido }) => {
			const base = baseNueva();
			const id = await crear(base, 'Harina');
			await crear(base, 'Azúcar');
			await insertarRepetido(base);
			await expect(editar(base, id, 'Harina')).resolves.toBeUndefined();
			await expect(editar(base, id, 'Azúcar')).rejects.toBeInstanceOf(NombreRepetido);
			await expect(editar(base, id, 'AZUCAR')).rejects.toBeInstanceOf(NombreRepetido);
		}
	);

	it.each(casos)(
		'en $entidad corregir solo mayúsculas o tildes del propio nombre funciona y queda guardado',
		async ({ crear, editar, leerNombre }) => {
			const base = baseNueva();
			const id = await crear(base, 'azucar');
			await editar(base, id, 'Azúcar');
			expect(await leerNombre(base, id)).toBe('Azúcar');
		}
	);

	it('duplicar tres veces la misma receta da tres nombres distintos', async () => {
		const base = baseNueva();
		const original = await crearReceta(base, {
			nombre: 'Alfajores',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		});
		const primero = await duplicarReceta(base, original, 'Alfajores (copia)');
		const segundo = await duplicarReceta(base, original, 'Alfajores (copia)');
		const tercero = await duplicarReceta(base, original, 'Alfajores (copia)');
		const nombres = await Promise.all(
			[primero, segundo, tercero].map(async (id) => (await obtenerReceta(base, id))?.nombre)
		);
		expect(nombres).toEqual(['Alfajores (copia)', 'Alfajores (copia) 2', 'Alfajores (copia) 3']);
	});

	it('ordena los ingredientes como en un diccionario', async () => {
		const base = baseNueva();
		for (const nombre of ['Óregano', 'Zanahoria', 'Ácido cítrico', 'almendra'])
			await crearIngrediente(base, {
				nombre,
				familia: 'peso',
				cantidadBase: 1000,
				precioCentavos: 10000
			});
		expect((await listarIngredientes(base)).map((ingrediente) => ingrediente.nombre)).toEqual([
			'Ácido cítrico',
			'almendra',
			'Óregano',
			'Zanahoria'
		]);
	});
});
