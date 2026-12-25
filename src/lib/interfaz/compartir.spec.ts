import { describe, expect, it, vi } from 'vitest';
import { compartirTexto } from './compartir';

function cancelacion(): Error {
	const error = new Error('Se cerró el diálogo');
	error.name = 'AbortError';
	return error;
}

describe('compartirTexto', () => {
	it('en nativa comparte y devuelve compartido', async () => {
		const compartirNativo = vi.fn().mockResolvedValue(undefined);
		await expect(compartirTexto('Pedido', { esNativa: () => true, compartirNativo })).resolves.toBe(
			'compartido'
		);
		expect(compartirNativo).toHaveBeenCalledWith('Pedido');
	});

	it('en nativa con otro error devuelve fallo', async () => {
		await expect(
			compartirTexto('Pedido', {
				esNativa: () => true,
				compartirNativo: () => Promise.reject(new Error('Sin app para compartir'))
			})
		).resolves.toBe('fallo');
	});

	it.each(['Share canceled', 'CANCELADO'])(
		'en nativa con %s devuelve cancelado',
		async (mensaje) => {
			await expect(
				compartirTexto('Pedido', {
					esNativa: () => true,
					compartirNativo: () => Promise.reject(new Error(mensaje))
				})
			).resolves.toBe('cancelado');
		}
	);

	it('en web con diálogo comparte y devuelve compartido', async () => {
		const compartirWeb = vi.fn().mockResolvedValue(undefined);
		await expect(compartirTexto('Pedido', { esNativa: () => false, compartirWeb })).resolves.toBe(
			'compartido'
		);
		expect(compartirWeb).toHaveBeenCalledWith('Pedido');
	});

	it('si se cierra el diálogo devuelve cancelado', async () => {
		await expect(
			compartirTexto('Pedido', {
				esNativa: () => false,
				compartirWeb: () => Promise.reject(cancelacion())
			})
		).resolves.toBe('cancelado');
	});

	it('si falla el diálogo devuelve fallo', async () => {
		await expect(
			compartirTexto('Pedido', {
				esNativa: () => false,
				compartirWeb: () => Promise.reject(new Error('No se pudo abrir'))
			})
		).resolves.toBe('fallo');
	});

	it('sin diálogo copia y devuelve copiado', async () => {
		const copiar = vi.fn().mockResolvedValue(undefined);
		await expect(
			compartirTexto('Pedido', { esNativa: () => false, compartirWeb: null, copiar })
		).resolves.toBe('copiado');
		expect(copiar).toHaveBeenCalledWith('Pedido');
	});

	it('si no se puede copiar devuelve fallo', async () => {
		await expect(
			compartirTexto('Pedido', {
				esNativa: () => false,
				compartirWeb: null,
				copiar: () => Promise.reject(new Error('Sin permiso'))
			})
		).resolves.toBe('fallo');
	});
});
