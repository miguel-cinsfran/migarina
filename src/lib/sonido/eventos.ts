import type { TipoVibracion } from '../haptica/vibrar';

export const TEMAS_DE_SONIDO = ['reposteria', 'papel'] as const;
export type TemaDeSonidos = (typeof TEMAS_DE_SONIDO)[number];

export const EVENTOS_DE_INTERFAZ = [
	'abrir',
	'volver',
	'seccion',
	'nuevo',
	'guardado',
	'agregado',
	'quitado',
	'pregunta',
	'cancelar',
	'eliminado',
	'error',
	'ajuste',
	'cobro',
	'entregado',
	'duplicado',
	'compartido',
	'calculado',
	'marcado',
	'desmarcado',
	'paso',
	'cuenta',
	'temporizador',
	'terminado',
	'respaldo'
] as const;
export type EventoDeInterfaz = (typeof EVENTOS_DE_INTERFAZ)[number];

export type EventoDeMiga =
	| 'mascota'
	| 'miga-maullido'
	| 'miga-canasta'
	| 'miga-harina'
	| 'miga-cuchara'
	| 'miga-caja'
	| 'miga-ovillo'
	| 'miga-ronroneo'
	| 'miga-olfatear'
	| 'miga-festejo'
	| 'miga-cosquillas'
	| 'miga-despierta'
	| 'miga-lamer'
	| 'miga-estornudo'
	| 'miga-cascabel'
	| 'miga-galleta'
	| 'miga-dormida'
	| 'miga-saludo';

export type Evento = EventoDeInterfaz | EventoDeMiga;

export type FamiliaSonido = 'interfaz' | 'miga';

export function variantes(nombre: string, cantidad: number): string[] {
	return Array.from({ length: cantidad }, (_, i) => `/sonidos/${nombre}-${i + 1}.mp3`);
}

export const rutasDeMiga: Record<EventoDeMiga, string[]> = {
	mascota: variantes('mascota', 16),
	'miga-maullido': variantes('miga-maullido', 11),
	'miga-canasta': variantes('miga-canasta', 2),
	'miga-harina': variantes('miga-harina', 2),
	'miga-cuchara': variantes('miga-cuchara', 2),
	'miga-caja': variantes('miga-caja', 2),
	'miga-ovillo': variantes('miga-ovillo', 2),
	'miga-ronroneo': variantes('miga-ronroneo', 4),
	'miga-olfatear': variantes('miga-olfatear', 2),
	'miga-festejo': variantes('miga-festejo', 3),
	'miga-cosquillas': variantes('miga-cosquillas', 3),
	'miga-despierta': variantes('miga-despierta', 2),
	'miga-lamer': variantes('miga-lamer', 2),
	'miga-estornudo': variantes('miga-estornudo', 1),
	'miga-cascabel': variantes('miga-cascabel', 2),
	'miga-galleta': variantes('miga-galleta', 2),
	'miga-dormida': variantes('miga-dormida', 6),
	'miga-saludo': variantes('miga-saludo', 2)
};

const papelAbrir = variantes('papel/abrir', 1);
const papelGuardado = variantes('papel/guardado', 2);
const papelQuitado = variantes('papel/quitado', 2);
const papelSeccion = variantes('papel/seccion', 2);
const papelAjuste = variantes('papel/ajuste', 1);
const papelRespaldo = variantes('papel/respaldo', 1);

export const rutasDeInterfaz: Record<TemaDeSonidos, Record<EventoDeInterfaz, string[]>> = {
	reposteria: {
		abrir: variantes('reposteria/abrir', 2),
		volver: variantes('reposteria/volver', 2),
		seccion: variantes('reposteria/seccion', 2),
		nuevo: variantes('reposteria/nuevo', 2),
		guardado: variantes('reposteria/guardado', 3),
		agregado: variantes('reposteria/agregado', 1),
		quitado: variantes('reposteria/quitado', 2),
		pregunta: variantes('reposteria/pregunta', 1),
		cancelar: variantes('reposteria/cancelar', 1),
		eliminado: variantes('reposteria/eliminado', 1),
		error: variantes('reposteria/error', 1),
		ajuste: variantes('reposteria/ajuste', 1),
		cobro: variantes('reposteria/cobro', 2),
		entregado: variantes('reposteria/entregado', 1),
		duplicado: variantes('reposteria/duplicado', 1),
		compartido: variantes('reposteria/compartido', 1),
		calculado: variantes('reposteria/calculado', 1),
		marcado: variantes('reposteria/marcado', 1),
		desmarcado: variantes('reposteria/desmarcado', 1),
		paso: variantes('reposteria/paso', 2),
		cuenta: variantes('reposteria/cuenta', 1),
		temporizador: variantes('reposteria/temporizador', 1),
		terminado: variantes('reposteria/terminado', 1),
		respaldo: variantes('reposteria/respaldo', 1)
	},
	papel: {
		abrir: papelAbrir,
		volver: papelAbrir,
		seccion: papelSeccion,
		nuevo: papelAbrir,
		guardado: papelGuardado,
		agregado: papelGuardado,
		quitado: papelQuitado,
		pregunta: variantes('papel/pregunta', 1),
		cancelar: variantes('papel/cancelar', 1),
		eliminado: variantes('papel/eliminado', 1),
		error: variantes('papel/error', 1),
		ajuste: papelAjuste,
		cobro: papelGuardado,
		entregado: papelGuardado,
		duplicado: papelGuardado,
		compartido: papelRespaldo,
		calculado: papelSeccion,
		marcado: papelGuardado,
		desmarcado: papelQuitado,
		paso: papelSeccion,
		cuenta: papelAjuste,
		temporizador: ['/sonidos/mascota_aviso.mp3'],
		terminado: papelGuardado,
		respaldo: papelRespaldo
	}
};

export function rutasDe(evento: Evento, tema: TemaDeSonidos): string[] {
	return familiaDe(evento) === 'miga'
		? rutasDeMiga[evento as EventoDeMiga]
		: rutasDeInterfaz[tema][evento as EventoDeInterfaz];
}

export function familiaDe(evento: Evento): FamiliaSonido {
	return evento === 'mascota' || evento.startsWith('miga-') ? 'miga' : 'interfaz';
}

export const vibraciones: Partial<Record<Evento, TipoVibracion>> = {
	guardado: 'corto',
	respaldo: 'corto',
	ajuste: 'corto',
	mascota: 'corto',
	'miga-maullido': 'corto',
	'miga-cosquillas': 'corto',
	'miga-despierta': 'corto',
	'miga-festejo': 'corto',
	eliminado: 'doble',
	quitado: 'doble',
	temporizador: 'doble',
	error: 'error',
	agregado: 'corto',
	cobro: 'corto',
	entregado: 'corto',
	terminado: 'corto',
	cuenta: 'corto',
	compartido: 'corto',
	duplicado: 'corto',
	marcado: 'corto',
	desmarcado: 'doble'
};

export function vibracionDeEvento(evento: Evento): TipoVibracion | null {
	return vibraciones[evento] ?? null;
}
