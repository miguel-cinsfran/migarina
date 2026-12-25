import { NombreRepetido } from '$lib/datos/consultas/comun';

export async function guardarConNombre(guardar: () => void | Promise<void>): Promise<boolean> {
	try {
		await guardar();
		return false;
	} catch (error) {
		if (error instanceof NombreRepetido) return true;
		throw error;
	}
}
