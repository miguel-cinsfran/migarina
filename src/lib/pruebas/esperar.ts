import { vi } from 'vitest';

// Cinco segundos dan margen con la máquina cargada sin salir de la ventana del anuncio.
export function esperar<T>(comprobacion: () => T | Promise<T>): Promise<T> {
	return vi.waitFor(comprobacion, { timeout: 5000 });
}
