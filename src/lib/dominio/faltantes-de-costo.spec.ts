import { describe, expect, it } from 'vitest';
import { faltantesDeCosto, type LineaParaFaltante } from './faltantes-de-costo';

function linea(parcial: Partial<LineaParaFaltante> = {}): LineaParaFaltante {
	return {
		ingredienteId: 'harina',
		nombre: 'Harina',
		familia: 'peso',
		unidad: 'g',
		...parcial
	};
}

describe('faltantesDeCosto', () => {
	it('separa el peso de taza que falta del resto del costo', () => {
		const lineas = [
			linea({ ingredienteId: 'azucar', nombre: 'Azúcar', unidad: 'taza' }),
			linea({ ingredienteId: 'betun', nombre: 'Betún, receta' })
		];

		expect(faltantesDeCosto(lineas, ['azucar', 'betun'])).toEqual({
			sinPesoDeTaza: ['Azúcar'],
			sinCosto: ['Betún, receta']
		});
	});

	it('cuenta cucharada y cucharadita de ingredientes de peso sin gramos por taza', () => {
		const lineas = [
			linea({ ingredienteId: 'azucar', nombre: 'Azúcar', unidad: 'cucharada' }),
			linea({ ingredienteId: 'sal', nombre: 'Sal', unidad: 'cucharadita' }),
			linea({ ingredienteId: 'leche', nombre: 'Leche', familia: 'volumen', unidad: 'taza' }),
			linea({
				ingredienteId: 'harina',
				nombre: 'Harina',
				unidad: 'taza',
				gramosPorTaza: 120
			})
		];

		expect(faltantesDeCosto(lineas, ['azucar', 'sal', 'leche', 'harina'])).toEqual({
			sinPesoDeTaza: ['Azúcar', 'Sal'],
			sinCosto: ['Leche', 'Harina']
		});
	});

	it('no repite un nombre aunque falte en dos líneas', () => {
		const lineas = [
			linea({ ingredienteId: 'harina', nombre: 'Harina', unidad: 'taza' }),
			linea({ ingredienteId: 'harina-2', nombre: 'Harina', unidad: 'g' })
		];

		expect(faltantesDeCosto(lineas, ['harina', 'harina-2'])).toEqual({
			sinPesoDeTaza: ['Harina'],
			sinCosto: []
		});
	});

	it('deja fuera los nombres vacíos y respeta el orden de los faltantes', () => {
		const lineas = [
			linea({ ingredienteId: 'borrado', nombre: '' }),
			linea({ ingredienteId: 'leche', nombre: 'Leche' }),
			linea({ ingredienteId: 'harina', nombre: 'Harina' })
		];

		expect(faltantesDeCosto(lineas, ['borrado', 'leche', 'harina'])).toEqual({
			sinPesoDeTaza: [],
			sinCosto: ['Leche', 'Harina']
		});
	});

	it('devuelve las dos listas vacías cuando no falta ningún costo', () => {
		expect(faltantesDeCosto([linea()], [])).toEqual({ sinPesoDeTaza: [], sinCosto: [] });
	});

	it('pide el peso de la taza si alguna línea del ingrediente va en taza sin peso', () => {
		const lineas = [
			linea({ ingredienteId: 'azucar', nombre: 'Azúcar', unidad: 'g' }),
			linea({ ingredienteId: 'azucar', nombre: 'Azúcar', unidad: 'taza' })
		];

		expect(faltantesDeCosto(lineas, ['azucar'])).toEqual({
			sinPesoDeTaza: ['Azúcar'],
			sinCosto: []
		});
	});

	it('pide el costo cuando todas las líneas en taza tienen peso conocido', () => {
		const lineas = [
			linea({ ingredienteId: 'azucar', nombre: 'Azúcar', unidad: 'g' }),
			linea({
				ingredienteId: 'azucar',
				nombre: 'Azúcar',
				unidad: 'taza',
				gramosPorTaza: 198
			})
		];

		expect(faltantesDeCosto(lineas, ['azucar'])).toEqual({
			sinPesoDeTaza: [],
			sinCosto: ['Azúcar']
		});
	});
});
