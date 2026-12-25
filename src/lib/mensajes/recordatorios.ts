import type { DiasDeEntregas } from '$lib/dominio/recordatorios';
import { TEXTOS_DE_PEDIDOS } from './pedidos';

const horaEnPalabras = TEXTOS_DE_PEDIDOS.horaEnPalabras;
import { plural } from './plural';

const NOMBRES_DE_DIA = [
	{ valor: 1, etiqueta: 'Lunes', plural: 'lunes' },
	{ valor: 2, etiqueta: 'Martes', plural: 'martes' },
	{ valor: 3, etiqueta: 'Miércoles', plural: 'miércoles' },
	{ valor: 4, etiqueta: 'Jueves', plural: 'jueves' },
	{ valor: 5, etiqueta: 'Viernes', plural: 'viernes' },
	{ valor: 6, etiqueta: 'Sábado', plural: 'sábados' },
	{ valor: 0, etiqueta: 'Domingo', plural: 'domingos' }
] as const;

export const TEXTOS_DE_RECORDATORIOS = {
	titulo: 'Recordatorios',
	descripcion: 'Avisos del teléfono para entregas y cobros.',
	noDisponible: 'Los avisos del teléfono solo funcionan en la app instalada.',
	sinPermiso:
		'El teléfono no dio permiso para las notificaciones. Actívalo en la configuración del sistema.',
	entregasTitulo: 'Avisos de entregas',
	entregasDetalle: (dias: DiasDeEntregas, hora: string) => {
		const cuando =
			dias === 'antes'
				? 'El día antes'
				: dias === 'mismo'
					? 'El mismo día'
					: 'El día antes y el mismo día';
		return `${cuando}, ${horaEnPalabras(hora)}.`;
	},
	horaEntregasEtiqueta: 'Hora de los avisos de entregas',
	diasEntregasLeyenda: 'Cuándo avisar',
	antesEtiqueta: 'El día antes',
	mismoEtiqueta: 'El mismo día',
	ambosEtiqueta: 'Los dos días',
	cobrosTitulo: 'Avisos de cobros',
	cobrosDetalle: (dia: number, hora: string) => {
		const nombre = NOMBRES_DE_DIA.find((item) => item.valor === dia)?.plural ?? 'lunes';
		return `Los ${nombre} ${horaEnPalabras(hora)}, si falta cobrar algún pedido.`;
	},
	diaCobrosLeyenda: 'Día de los avisos de cobros',
	diasDeLaSemana: NOMBRES_DE_DIA.map(({ valor, etiqueta }) => ({ valor, etiqueta })),
	horaCobrosEtiqueta: 'Hora de los avisos de cobros',
	respaldoTitulo: 'Recordatorio de respaldo',
	respaldoDetalle: (hora: string) => `El primer día de cada mes, ${horaEnPalabras(hora)}.`,
	horaRespaldoEtiqueta: 'Hora del recordatorio de respaldo',
	sonidoLeyenda: 'Sonido',
	sonido: {
		agudosEtiqueta: 'Maullidos agudos',
		largoEtiqueta: 'Maullido largo',
		cercaEtiqueta: 'Maullidos de cerca',
		telefonoEtiqueta: 'El del teléfono'
	},
	canal: 'Recordatorios',
	botonProbar: 'Probar aviso',
	pruebaProgramada: 'El aviso de prueba llega en 3 segundos.',
	errorPrueba: 'No se pudo programar el aviso de prueba.',
	errorGuardar: 'No se pudo guardar el cambio.',
	tituloAvisoPrueba: 'Prueba',
	avisoPrueba: 'Así suenan los recordatorios.',
	tituloAvisoEntregas: 'Entregas',
	tituloAvisoCobros: 'Cobros',
	tituloAvisoRespaldo: 'Respaldo',
	avisoEntregaManana: (nombre: string | null, hora = '') =>
		`Mañana entregas ${nombre === null ? 'un pedido' : `el pedido de ${nombre}`}${hora ? `, ${hora}` : ''}.`,
	avisoEntregaHoy: (nombre: string | null, hora = '') =>
		`Hoy entregas ${nombre === null ? 'un pedido' : `el pedido de ${nombre}`}${hora ? `, ${hora}` : ''}.`,
	avisoCobros: (cantidad: number, importe: string) =>
		`Falta cobrar ${importe} de ${plural(cantidad, 'pedido', 'pedidos')}.`,
	avisoRespaldo: 'Exporta el respaldo de tus datos.'
};
