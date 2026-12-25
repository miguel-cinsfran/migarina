import { describe, expect, it, vi } from 'vitest';
import { NombreRepetido } from '$lib/datos/consultas/comun';
import { guardarConNombre } from './guardar-con-nombre';

describe('guardarConNombre', () => {
	it('devuelve false cuando el guardado sale bien', async () => {
		const guardar = vi.fn();
		expect(await guardarConNombre(guardar)).toBe(false);
		expect(guardar).toHaveBeenCalledOnce();
	});

	it('devuelve true solo cuando el error es NombreRepetido', async () => {
		expect(
			await guardarConNombre(() => {
				throw new NombreRepetido();
			})
		).toBe(true);
	});

	it('deja pasar cualquier otro error', async () => {
		await expect(
			guardarConNombre(() => {
				throw new Error('Otro fallo');
			})
		).rejects.toThrow('Otro fallo');
	});
});
