import { describe, expect, it } from 'vitest';
import { costoDeLinea } from './costos';
import { necesidadesDeCompra } from './mercado';
import type { LineaDeReceta, Receta } from './tipos';
import { comoIngrediente, entradasDeCompra, incluye, tandasDeAdentro } from './recetas-dentro';

const recetas = new Map<string, Receta>([
	[
		'betun',
		{
			id: 'betun',
			nombre: 'Betún',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 1200, unidad: 'g' }
		}
	],
	[
		'pastel',
		{
			id: 'pastel',
			nombre: 'Pastel',
			piezas: 12,
			recargoPorciento: null,
			preparacion: ''
		}
	]
]);

const lineasPorReceta = new Map<string, LineaDeReceta[]>([
	[
		'pastel',
		[
			{ ingredienteId: 'mantequilla', cantidad: 200, unidad: 'g' },
			{ ingredienteId: 'betun', cantidad: 300, unidad: 'g', esReceta: true }
		]
	],
	[
		'betun',
		[
			{ ingredienteId: 'mantequilla', cantidad: 100, unidad: 'g' },
			{ ingredienteId: 'azucar', cantidad: 200, unidad: 'g' }
		]
	]
]);

describe('recetas dentro de recetas', () => {
	it('incluye recorre hasta el tercer nivel', () => {
		const profundas = new Map<string, LineaDeReceta[]>([
			['pastel', [{ ingredienteId: 'betun', cantidad: 300, unidad: 'g', esReceta: true }]],
			['betun', [{ ingredienteId: 'relleno', cantidad: 200, unidad: 'g', esReceta: true }]],
			['relleno', [{ ingredienteId: 'azucar', cantidad: 100, unidad: 'g' }]]
		]);
		expect(incluye('pastel', 'relleno', profundas)).toBe(true);
		expect(incluye('relleno', 'pastel', profundas)).toBe(false);
		expect(incluye('pastel', 'pastel', profundas)).toBe(false);
	});

	it('incluye no se cuelga con un ciclo escrito en la base', () => {
		const ciclo = new Map<string, LineaDeReceta[]>([
			['a', [{ ingredienteId: 'b', cantidad: 100, unidad: 'g', esReceta: true }]],
			['b', [{ ingredienteId: 'a', cantidad: 100, unidad: 'g', esReceta: true }]]
		]);
		expect(incluye('a', 'ausente', ciclo)).toBe(false);
	});

	it('comoIngrediente convierte el rinde y conserva el costo exacto', () => {
		const betun = recetas.get('betun')!;
		expect(comoIngrediente(betun, 1800037)).toMatchObject({
			id: 'betun',
			nombre: 'Betún',
			familia: 'peso',
			cantidadBase: 1200,
			costoCc: 1800037
		});
		const jarabe: Receta = {
			...betun,
			id: 'jarabe',
			nombre: 'Jarabe',
			rinde: { cantidad: 1.5, unidad: 'l' }
		};
		expect(comoIngrediente(jarabe, 500000)).toMatchObject({
			familia: 'volumen',
			cantidadBase: 1500,
			costoCc: 500000
		});
	});

	it('entradasDeCompra baja a las recetas de adentro sin redondear tandas', () => {
		expect(entradasDeCompra('pastel', 2, recetas, lineasPorReceta)).toEqual([
			{
				lineas: [{ ingredienteId: 'mantequilla', cantidad: 200, unidad: 'g' }],
				tandas: 2
			},
			{
				lineas: [
					{ ingredienteId: 'mantequilla', cantidad: 100, unidad: 'g' },
					{ ingredienteId: 'azucar', cantidad: 200, unidad: 'g' }
				],
				tandas: 0.5
			}
		]);
	});

	it('entradasDeCompra baja por tres niveles', () => {
		const conRelleno = new Map(recetas);
		conRelleno.set('relleno', {
			id: 'relleno',
			nombre: 'Relleno',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 500, unidad: 'g' }
		});
		const lineas = new Map<string, LineaDeReceta[]>([
			['pastel', [{ ingredienteId: 'betun', cantidad: 600, unidad: 'g', esReceta: true }]],
			['betun', [{ ingredienteId: 'relleno', cantidad: 250, unidad: 'g', esReceta: true }]],
			['relleno', [{ ingredienteId: 'azucar', cantidad: 100, unidad: 'g' }]]
		]);
		expect(entradasDeCompra('pastel', 1, conRelleno, lineas)).toEqual([
			{ lineas: [], tandas: 1 },
			{ lineas: [], tandas: 0.5 },
			{
				lineas: [{ ingredienteId: 'azucar', cantidad: 100, unidad: 'g' }],
				tandas: 0.25
			}
		]);
	});

	it('entradasDeCompra no se cuelga con un ciclo', () => {
		const conCiclo = new Map(recetas);
		conCiclo.set('a', {
			id: 'a',
			nombre: 'A',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 100, unidad: 'g' }
		});
		conCiclo.set('b', {
			id: 'b',
			nombre: 'B',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 100, unidad: 'g' }
		});
		const ciclo = new Map<string, LineaDeReceta[]>([
			['a', [{ ingredienteId: 'b', cantidad: 100, unidad: 'g', esReceta: true }]],
			['b', [{ ingredienteId: 'a', cantidad: 100, unidad: 'g', esReceta: true }]]
		]);
		expect(entradasDeCompra('a', 1, conCiclo, ciclo)).toEqual([
			{ lineas: [], tandas: 1 },
			{
				lineas: [{ ingredienteId: 'a', cantidad: 100, unidad: 'g', esReceta: true }],
				tandas: 1
			}
		]);
	});

	it('deja en faltantes las líneas de receta que no se pueden resolver', () => {
		const conRecetas = new Map(recetas);
		conRecetas.set('sin-rinde', {
			id: 'sin-rinde',
			nombre: 'Sin rinde',
			piezas: 1,
			recargoPorciento: null,
			preparacion: ''
		});
		const lineas = new Map<string, LineaDeReceta[]>([
			[
				'pastel',
				[
					{ ingredienteId: 'no-existe', cantidad: 100, unidad: 'g', esReceta: true },
					{ ingredienteId: 'sin-rinde', cantidad: 100, unidad: 'g', esReceta: true },
					{ ingredienteId: 'betun', cantidad: 1, unidad: 'taza', esReceta: true }
				]
			],
			['betun', [{ ingredienteId: 'mantequilla', cantidad: 100, unidad: 'g' }]]
		]);
		expect(
			necesidadesDeCompra(entradasDeCompra('pastel', 1, conRecetas, lineas), new Map())
		).toMatchObject({ faltantes: ['no-existe', 'sin-rinde', 'betun'] });
	});
});

describe('tandas de una receta usada dentro de otra', () => {
	const betun = recetas.get('betun')!;

	it('redondea hacia arriba sin subir por la coma flotante', () => {
		expect(tandasDeAdentro(84, 'g', betun)).toBe(0.07);
		expect(tandasDeAdentro(168, 'g', betun)).toBe(0.14);
		expect(tandasDeAdentro(300, 'g', betun)).toBe(0.25);
		expect(tandasDeAdentro(400, 'g', betun)).toBe(0.34);
	});

	it('una receta que rinde unidades suma al costo y baja a la compra en proporción', () => {
		const tortillas: Receta = {
			id: 'tortillas',
			nombre: 'Tortillas',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 20, unidad: 'u' }
		};
		const conTortillas = new Map(recetas);
		conTortillas.set('tortillas', tortillas);
		conTortillas.set('tacos', {
			id: 'tacos',
			nombre: 'Tacos',
			piezas: 3,
			recargoPorciento: null,
			preparacion: ''
		});
		expect(comoIngrediente(tortillas, 6000)).toMatchObject({
			familia: 'conteo',
			cantidadBase: 20,
			costoCc: 6000
		});
		expect(
			costoDeLinea(comoIngrediente(tortillas, 6000), {
				ingredienteId: 'tortillas',
				cantidad: 3,
				unidad: 'u'
			})
		).toBe(900);
		expect(
			entradasDeCompra(
				'tacos',
				1,
				conTortillas,
				new Map([
					['tacos', [{ ingredienteId: 'tortillas', cantidad: 3, unidad: 'u', esReceta: true }]]
				])
			)
		).toEqual([
			{ lineas: [], tandas: 1 },
			{ lineas: [], tandas: 0.15 }
		]);
	});

	it('una receta que rinde unidades se usa en docenas', () => {
		const tortillas: Receta = {
			id: 'tortillas',
			nombre: 'Tortillas',
			piezas: 1,
			recargoPorciento: null,
			preparacion: '',
			rinde: { cantidad: 20, unidad: 'u' }
		};
		expect(tandasDeAdentro(1, 'docena', tortillas)).toBe(0.6);
	});
});
