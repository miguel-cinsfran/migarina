import { describe, expect, it } from 'vitest';
import {
	duracionesDelPaso,
	nombreDeUnidad,
	pasosDePreparacion,
	textoDeCantidad,
	textoDeCantidadDeFamilia,
	textoDeIngrediente,
	textoDeRestante
} from './recetario';

describe('textoDeCantidad', () => {
	it('pasa a kilos y litros desde mil cuando queda exacto', () => {
		expect(textoDeCantidad(1400, 'g')).toBe('1.4 kilos');
		expect(textoDeCantidad(1000, 'g')).toBe('1 kilo');
		expect(textoDeCantidad(2250, 'ml')).toBe('2.25 litros');
		expect(textoDeCantidad(600 * 2.5, 'g')).toBe('1.5 kilos');
	});

	it('no redondea ni convierte por debajo de mil', () => {
		expect(textoDeCantidad(1234, 'g')).toBe('1234 gramos');
		expect(textoDeCantidad(999, 'ml')).toBe('999 mililitros');
		expect(textoDeCantidad(1500, 'u')).toBe('1500 unidades');
		expect(textoDeCantidad(1500, 'kg')).toBe('1500 kilos');
	});

	it('limpia el ruido de los decimales al escalar', () => {
		expect(textoDeCantidad(0.1 + 0.2, 'kg')).toBe('0.3 kilos');
	});

	it('toma la unidad base de la familia', () => {
		expect(textoDeCantidadDeFamilia(1250, 'peso')).toBe('1.25 kilos');
		expect(textoDeCantidadDeFamilia(1, 'volumen')).toBe('1 mililitro');
		expect(textoDeCantidadDeFamilia(3, 'conteo')).toBe('3 unidades');
	});

	it('la lectura de la receta también dice kilos', () => {
		expect(textoDeIngrediente(1500, 'g', 'Harina')).toBe('1.5 kilos de Harina');
	});

	it('dice las fracciones de cocina con palabras', () => {
		expect(textoDeCantidad(0.5, 'taza')).toBe('media taza');
		expect(textoDeCantidad(0.25, 'taza')).toBe('un cuarto de taza');
		expect(textoDeCantidad(0.33, 'taza')).toBe('un tercio de taza');
		expect(textoDeCantidad(0.67, 'taza')).toBe('dos tercios de taza');
		expect(textoDeCantidad(0.75, 'taza')).toBe('tres cuartos de taza');
		expect(textoDeCantidad(1, 'taza')).toBe('1 taza');
		expect(textoDeCantidad(1.5, 'taza')).toBe('1 taza y media');
		expect(textoDeCantidad(2.25, 'taza')).toBe('2 tazas y un cuarto');
		expect(textoDeCantidad(2.75, 'taza')).toBe('2 tazas y tres cuartos');
		expect(textoDeCantidad(0.5, 'cucharada')).toBe('media cucharada');
		expect(textoDeCantidad(1.5, 'cucharadita')).toBe('1 cucharadita y media');
		expect(textoDeCantidad(2.5, 'taza')).toBe('2 tazas y media');
		expect(textoDeCantidad(1.2, 'taza')).toBe('1.2 tazas');
	});
});

describe('pasosDePreparacion', () => {
	it('quita las viñetas del ejemplo', () => {
		expect(
			pasosDePreparacion('•Acrema 90 g de mantequilla\n• Agrega azúcar\n- Hornea 12 minutos')
		).toEqual(['Acrema 90 g de mantequilla', 'Agrega azúcar', 'Hornea 12 minutos']);
	});

	it('quita la numeración con punto o paréntesis y salta renglones vacíos', () => {
		expect(pasosDePreparacion('1. Mezclar\n\n2) Hornear')).toEqual(['Mezclar', 'Hornear']);
	});

	it('devuelve vacío con texto vacío o solo espacios', () => {
		expect(pasosDePreparacion('')).toEqual([]);
		expect(pasosDePreparacion('  \n   \n')).toEqual([]);
	});

	it('conserva un paso que empieza con un número que no es numeración', () => {
		expect(pasosDePreparacion('180 grados por 12 minutos')).toEqual(['180 grados por 12 minutos']);
	});

	it('quita el asterisco y recorta espacios', () => {
		expect(pasosDePreparacion('  *  Mezclar bien  ')).toEqual(['Mezclar bien']);
	});
});

describe('textoDeIngrediente', () => {
	it('usa el plural en peso y volumen', () => {
		expect(textoDeIngrediente(400, 'g', 'Mantequilla')).toBe('400 gramos de Mantequilla');
		expect(textoDeIngrediente(1.5, 'l', 'Leche')).toBe('1.5 litros de Leche');
	});

	it('usa el singular solo cuando la cantidad es exactamente 1', () => {
		expect(textoDeIngrediente(1, 'kg', 'Harina')).toBe('1 kilo de Harina');
		expect(textoDeIngrediente(1, 'u', 'Huevos')).toBe('1 unidad de Huevos');
		expect(textoDeIngrediente(3, 'u', 'Huevos')).toBe('3 unidades de Huevos');
		expect(textoDeIngrediente(2, 'docena', 'Huevos')).toBe('2 docenas de Huevos');
	});

	it('nombra cada unidad sin abreviaturas', () => {
		expect(textoDeIngrediente(250, 'ml', 'Leche')).toBe('250 mililitros de Leche');
		expect(textoDeIngrediente(1, 'ml', 'Leche')).toBe('1 mililitro de Leche');
		expect(textoDeIngrediente(2, 'kg', 'Harina')).toBe('2 kilos de Harina');
		expect(textoDeIngrediente(1, 'l', 'Leche')).toBe('1 litro de Leche');
		expect(textoDeIngrediente(1, 'docena', 'Huevos')).toBe('1 docena de Huevos');
		expect(textoDeIngrediente(1, 'g', 'Azúcar')).toBe('1 gramo de Azúcar');
	});
});

describe('nombreDeUnidad', () => {
	it('devuelve el plural salvo cantidad exactamente 1', () => {
		expect(nombreDeUnidad('g', 400)).toBe('gramos');
		expect(nombreDeUnidad('g', 1)).toBe('gramo');
	});

	it('nombra todas las unidades en singular y plural', () => {
		expect(nombreDeUnidad('kg', 1)).toBe('kilo');
		expect(nombreDeUnidad('docena', 2)).toBe('docenas');
		expect(nombreDeUnidad('taza', 1)).toBe('taza');
		expect(nombreDeUnidad('taza', 2)).toBe('tazas');
	});
});

describe('duracionesDelPaso', () => {
	it('encuentra minutos, horas compuestas y medias horas', () => {
		expect(duracionesDelPaso('Hornea 15 minutos.')).toEqual([{ ms: 900000, texto: '15 minutos' }]);
		expect(duracionesDelPaso('Reposa 1 hora y 30 minutos.')).toEqual([
			{ ms: 5400000, texto: '1 hora y 30 minutos' }
		]);
		expect(duracionesDelPaso('Reposa 1 hora 30 minutos.')).toEqual([
			{ ms: 5400000, texto: '1 hora 30 minutos' }
		]);
		expect(duracionesDelPaso('Deja reposar media hora')).toEqual([
			{ ms: 1800000, texto: 'media hora' }
		]);
	});

	it('entiende decimales, abreviaturas, segundos, mayúsculas y palabras de uno', () => {
		expect(duracionesDelPaso('HORNEA 15 MINUTOS')).toEqual([{ ms: 900000, texto: '15 MINUTOS' }]);
		expect(duracionesDelPaso('1,5 horas')).toEqual([{ ms: 5400000, texto: '1,5 horas' }]);
		expect(duracionesDelPaso('20 min')).toEqual([{ ms: 1200000, texto: '20 min' }]);
		expect(duracionesDelPaso('30 segundos')).toEqual([{ ms: 30000, texto: '30 segundos' }]);
		expect(duracionesDelPaso('un minuto')).toEqual([{ ms: 60000, texto: 'un minuto' }]);
		expect(duracionesDelPaso('una hora')).toEqual([{ ms: 3600000, texto: 'una hora' }]);
	});

	it('toma el primero de un rango', () => {
		expect(duracionesDelPaso('10 a 12 minutos')).toEqual([{ ms: 600000, texto: '10 minutos' }]);
		expect(duracionesDelPaso('10-12 minutos')).toEqual([{ ms: 600000, texto: '10 minutos' }]);
	});

	it('devuelve las duraciones en orden, sin repetir el mismo ms y hasta tres', () => {
		expect(duracionesDelPaso('20 min y luego 5 min más')).toEqual([
			{ ms: 1200000, texto: '20 min' },
			{ ms: 300000, texto: '5 min' }
		]);
		expect(duracionesDelPaso('15 minutos y 15 min')).toEqual([{ ms: 900000, texto: '15 minutos' }]);
		expect(duracionesDelPaso('1 min, 2 min, 3 min y 4 min')).toEqual([
			{ ms: 60000, texto: '1 min' },
			{ ms: 120000, texto: '2 min' },
			{ ms: 180000, texto: '3 min' }
		]);
	});

	it('no confunde cantidades ni temperaturas con duraciones', () => {
		expect(duracionesDelPaso('2 tazas de harina a 180 grados')).toEqual([]);
	});
});

describe('textoDeRestante', () => {
	it('redondea hacia arriba al segundo y muestra minutos y segundos', () => {
		expect(textoDeRestante(899000)).toBe('14:59');
		expect(textoDeRestante(5000)).toBe('0:05');
		expect(textoDeRestante(4001)).toBe('0:05');
	});

	it('muestra horas con dos casillas de minutos y segundos', () => {
		expect(textoDeRestante(3723000)).toBe('1:02:03');
	});
});
