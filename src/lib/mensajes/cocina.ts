import { textoDeTandas } from './preparar';
import { plural } from './plural';
import { TEXTOS_DE_RECETAS } from './recetas';

export const TEXTOS_DE_COCINA = {
	botonCocinar: 'Cocinar',
	titulo: (nombre: string) => `Cocinar ${nombre}`,
	tituloDefecto: 'Cocinar',
	paraTandas: (tandas: string, piezas: number) =>
		`Para ${tandas}, ${plural(piezas, 'pieza', 'piezas')}.`,
	ingredientesTitulo: 'Ingredientes',
	pasosTitulo: 'Pasos',
	sinPasos: `Esta receta no tiene pasos. Se escriben en ${TEXTOS_DE_RECETAS.datosTitulo}.`,
	paso: (n: number, total: number, texto: string) => `Paso ${n} de ${total}. ${texto}`,
	botonAnterior: 'Paso anterior',
	botonSiguiente: 'Paso siguiente',
	botonTerminar: 'Terminar',
	primerPaso: 'Es el primer paso.',
	terminada: 'Receta terminada.',
	botonTemporizador: (texto: string) => `Temporizador de ${texto}`,
	temporizadorEnMarcha: (texto: string) => `Temporizador de ${texto} en marcha.`,
	faltan: (tiempo: string) => `Faltan ${tiempo}.`,
	botonDetener: 'Detener temporizador',
	temporizadorDetenido: 'Temporizador detenido.',
	temporizadorTerminado: (texto: string) => `Terminó el temporizador de ${texto}.`,
	canal: 'Temporizador de cocina',
	botonReiniciar: 'Empezar de nuevo',
	reiniciada: 'Volviste al primer paso.',
	faltanDe: (tiempo: string, receta: string) => `${receta}: faltan ${tiempo}.`,
	tituloAviso: 'Terminó el temporizador',
	avisoTemporizador: (texto: string, receta: string) => `${texto} de ${receta}.`,
	yaEstabasPreparando: (tandas: number) => `Ya estabas preparando ${textoDeTandas(tandas)}.`
};
