import { describe, expect, it } from 'vitest';
import { textoDeCantidad } from '$lib/dominio/recetario';
import { M } from './ui';

describe('anuncio al agregar un ingrediente a la receta', () => {
	it('dice la cantidad igual que la receta', () => {
		expect(
			M.recetas.anuncioAgregadaLinea(
				'Harina',
				textoDeCantidad(0.5, 'kg'),
				'Precio por pieza $3.00.'
			)
		).toBe('Se agregó Harina, 0.5 kilos. Precio por pieza $3.00.');
	});
});
