import { AJUSTES } from '$lib/preferencias/ajustes';

export function migaSeMuestra(): boolean {
	return AJUSTES.miga.mostrar.leer();
}

export function mostrarAMiga(valor: boolean): void {
	AJUSTES.miga.mostrar.guardar(valor);
}
