import { plural } from './plural';

const respaldoImportado = (ingredientes: number, recetas: number) =>
	`Respaldo importado: ${plural(ingredientes, 'ingrediente', 'ingredientes')} y ${plural(recetas, 'receta', 'recetas')}.`;

export const TEXTOS_DE_RESPALDO = {
	titulo: 'Respaldo',
	descripcion: 'Guarda una copia de tus datos en un archivo o recupera una copia anterior.',
	botonExportar: 'Exportar respaldo',
	androidViejo:
		'Este teléfono tiene Android 10 o anterior. La app no puede guardar copias en Documentos.',
	automatica: 'Copia automática',
	automaticaDetalle: 'Una por semana en Documentos. Quedan las últimas cuatro.',
	ultimaAutomatica: (fecha: string) => `Última copia automática: ${fecha}.`,
	sinAutomatica: 'Todavía no hay ninguna copia automática.',
	etiquetaArchivo: 'Archivo de respaldo',
	avisoReemplazo: 'Importar reemplaza todos los datos guardados.',
	botonReemplazar: 'Sí, reemplazar todo',
	respaldoGuardado: (nombre: string) => `Respaldo guardado como ${nombre}.`,
	respaldoEnDocumentos: (nombre: string) => `Respaldo guardado en Documentos como ${nombre}.`,
	contenido: (
		fecha: string,
		pedidos: number,
		recetas: number,
		ingredientes: number,
		mercancias: number
	) =>
		`Respaldo del ${fecha}. Trae ${plural(pedidos, 'pedido', 'pedidos')}, ${plural(recetas, 'receta', 'recetas')}, ${plural(ingredientes, 'ingrediente', 'ingredientes')} y ${plural(mercancias, 'mercancía', 'mercancías')}.`,
	errorGuardar: 'No se pudo guardar el respaldo.',
	errorElegir: 'Elige un archivo de respaldo.',
	errorFormato: 'Ese archivo no es un respaldo de Migarina o está dañado.',
	errorVersion: 'Ese respaldo es de una versión más nueva de la app.',
	errorCopiaPrevia:
		'No se pudo guardar una copia de los datos actuales. Pulsa otra vez para reemplazar igual.',
	respaldoImportado,
	importadoConCopia: (ingredientes: number, recetas: number, nombre: string) =>
		`${respaldoImportado(ingredientes, recetas)} Lo anterior quedó en ${nombre}.`,
	errorImportar: 'No se pudo importar el respaldo.'
};
