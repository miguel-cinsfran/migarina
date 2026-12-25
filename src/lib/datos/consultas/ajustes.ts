import { MEDIDAS_DE_FABRICA } from '$lib/dominio/medidas';
import {
	type Ajustes as AjustesDeBase,
	db as basePredeterminada,
	type BaseDeDatos,
	type Recordatorios
} from '../db';

export type Ajustes = Omit<AjustesDeBase, 'recordatorios'> & {
	recordatorios: Recordatorios;
};

export async function obtenerAjustes(base: BaseDeDatos = basePredeterminada): Promise<Ajustes> {
	const ajustes = await base.ajustes.get(1);
	if (!ajustes) throw new Error('No existen los ajustes');
	// Una base creada antes de que existiera el campo no lo trae, y ausente
	// tiene que leerse como encendido: si no, una actualizacion apaga los
	// sonidos sin que nadie lo pida.
	return {
		...ajustes,
		sonidos: ajustes.sonidos ?? true,
		recordatorios: ajustes.recordatorios ?? { entregas: false, cobros: false, respaldo: false },
		medidas: ajustes.medidas ?? MEDIDAS_DE_FABRICA
	} as Ajustes;
}

export async function hayDatosCargados(base: BaseDeDatos = basePredeterminada): Promise<boolean> {
	const [ingredientes, recetas, mercancias, decoraciones] = await Promise.all([
		base.ingredientes.count(),
		base.recetas.count(),
		base.mercancias.count(),
		base.decoraciones.count()
	]);
	return ingredientes > 0 || recetas > 0 || mercancias > 0 || decoraciones > 0;
}

export async function guardarAjustes(
	base: BaseDeDatos,
	cambios: Partial<Omit<Ajustes, 'id'>>
): Promise<void> {
	const ajustes = await base.ajustes.get(1);
	if (!ajustes) throw new Error('No existen los ajustes');
	await base.ajustes.put({ ...ajustes, ...cambios } as AjustesDeBase);
}
