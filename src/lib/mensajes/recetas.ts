import type { FaltantesDeCosto } from '$lib/dominio/faltantes-de-costo';
import { plural } from './plural';

const listaDeNombres = new Intl.ListFormat('es');

function nombresDeFaltantes(nombres: string[]): string {
	if (nombres.length > 3) {
		return `${nombres.slice(0, 2).join(', ')} y ${nombres.length - 2} más`;
	}
	return listaDeNombres.format(nombres);
}

export const TEXTOS_DE_RECETAS = {
	descripcion: 'Arma tus recetas y mira cuánto cuesta cada pieza.',
	cargando: 'Cargando recetas.',
	formTituloAgregar: 'Agregar receta',
	formTituloEditar: 'Editar receta',
	errorNombre: 'Escribe el nombre de la receta',
	errorPiezas: 'Escribe cuántas piezas salen por tanda',
	errorPiezasEntero: 'Escribe un número entero de piezas',
	etiquetaPiezas: 'Piezas por tanda',
	etiquetaMinutosDeTrabajo: 'Minutos de trabajo por tanda, opcional',
	errorMinutosDeTrabajo: 'Escribe un número entero de minutos',
	etiquetaPreparacion: 'Preparación, un paso por renglón, opcional',
	botonGuardar: 'Guardar receta',
	listaTitulo: 'Recetas guardadas',
	listaVacia: 'No hay recetas.',
	ficha: (nombre: string, piezas: number) =>
		`${nombre}, ${plural(piezas, 'pieza', 'piezas')} por tanda`,
	fichaDetalle: (piezas: number) => `Rinde ${plural(piezas, 'pieza', 'piezas')} por tanda.`,
	detalleConPrecio: (ganancia: string, piezas: number) =>
		ganancia
			? `${ganancia} ${TEXTOS_DE_RECETAS.fichaDetalle(piezas)}`
			: TEXTOS_DE_RECETAS.fichaDetalle(piezas),
	fichaConPrecio: (nombre: string, precio: string, detalle: string) =>
		`${nombre}, ${precio} por pieza. ${detalle}`,
	lineasTitulo: 'Ingredientes de la receta',
	lineasVacias: 'Esta receta no tiene ingredientes.',
	unidades: {
		g: 'gramos',
		kg: 'kilos',
		ml: 'mililitros',
		l: 'litros',
		u: 'unidades',
		docena: 'docenas',
		taza: 'tazas',
		cucharada: 'cucharadas',
		cucharadita: 'cucharaditas'
	},
	linea: (nombre: string, cantidad: string) => `${nombre || 'Ingrediente faltante'}, ${cantidad}`,
	quitarDe: (nombre: string) => `Quitar ${nombre || 'ingrediente faltante'} de la receta`,
	agregarLineaTitulo: 'Agregar ingrediente a la receta',
	sinIngredientesAviso: 'No hay ingredientes. Agrega uno en la sección Ingredientes.',
	etiquetaIngrediente: 'Ingrediente',
	eligeIngrediente: 'Elige un ingrediente',
	etiquetaCantidad: 'Cantidad',
	etiquetaUnidad: 'Unidad',
	etiquetaPesoDeTaza: (nombre: string) => `Cuánto pesa una taza de ${nombre}, en gramos`,
	ayudaPesoDeTaza: 'Se guarda en el ingrediente.',
	botonAgregarIngrediente: 'Agregar ingrediente',
	extrasTitulo: 'Extras',
	extrasDescripcion: 'Empaque, decoración, gas: lo que cuesta y no es un ingrediente.',
	guardadosTitulo: 'Guardados',
	soloDeEstaRecetaTitulo: 'Solo de esta receta',
	gastosDescripcion: 'Los extras de esta receta se cuentan por tanda o por pieza.',
	sinExtrasGuardados: 'Lo que se usa en varias recetas se guarda una vez y se marca aquí.',
	botonGuardarExtraNuevo: 'Guardar un extra nuevo',
	botonAgregarExtra: 'Agregar extra',
	gastoCadaLeyenda: 'Se cuenta',
	gastoCadaTanda: 'Una vez por tanda',
	gastoCadaPieza: 'Por cada pieza',
	gastoEnLista: (concepto: string, monto: string, cada?: string) =>
		cada === 'pieza' ? `${concepto}, ${monto} por pieza` : `${concepto}, ${monto} por tanda`,
	extrasVacios: 'Ninguno agregado.',
	quitarExtraDe: (concepto: string) => `Quitar el extra ${concepto}`,
	errorMonto: 'Escribe un monto mayor que cero',
	resumenTitulo: 'Cuánto cuesta',
	resumenVacio: 'Esta receta no tiene ingredientes. El costo y el precio aparecen al agregar uno.',
	resumenIncompleto: (faltantes: FaltantesDeCosto) => {
		const frases: string[] = [];
		if (faltantes.sinPesoDeTaza.length > 0)
			frases.push(`Falta el peso de una taza de ${nombresDeFaltantes(faltantes.sinPesoDeTaza)}.`);
		if (faltantes.sinCosto.length > 0)
			frases.push(`Falta el costo de ${nombresDeFaltantes(faltantes.sinCosto)}.`);
		return frases.length > 0 ? frases.join(' ') : 'Costo incompleto.';
	},
	resumenFaltaPiezas: 'Escribe las piezas por tanda para calcular el precio por pieza.',
	resumenEtiquetaIngredientes: 'Ingredientes:',
	resumenEtiquetaExtras: 'Extras:',
	resumenEtiquetaTrabajo: 'Trabajo y gastos fijos:',
	resumenAvisoGanancia: 'La ganancia es aparte de lo que paga el trabajo.',
	resumenFaltaTrabajo: 'Falta escribir cuánto vale una hora, en Configuración.',
	resumenEtiquetaTotal: 'Costo de la tanda:',
	resumenEtiquetaPorPieza: 'Costo por pieza:',
	resumenEtiquetaPrecio: 'Precio de venta por pieza:',
	resumenEtiquetaGanancia: 'Ganancia por pieza:',
	resumenEtiquetaDocena: 'Precio de la docena:',
	detalleTituloDefecto: 'Receta',
	noEncontradaTitulo: 'Receta no encontrada',
	noEncontradaTexto: 'La receta que buscas no existe.',
	rinde: (piezas: number) => `Rinde ${plural(piezas, 'pieza', 'piezas')}.`,
	cantidadTandaLeyenda: 'Cantidad a preparar',
	cantidadMedia: 'Media tanda',
	cantidadUna: 'Una tanda',
	cantidadDoble: 'El doble',
	cantidadOtra: 'Otra cantidad',
	etiquetaTandasLibres: 'Tandas',
	botonCalcularTandas: 'Calcular',
	errorTandasLibres: 'Escribe un número de tandas mayor que cero',
	anuncioOtraCantidad: (tandas: number, piezas: number) =>
		`Cantidades para ${String(tandas)} ${tandas === 1 ? 'tanda' : 'tandas'}. Rinde ${plural(piezas, 'pieza', 'piezas')}.`,
	verIngredientesTitulo: 'Ingredientes',
	verSinIngredientes: 'Esta receta no tiene ingredientes.',
	verPreparacionTitulo: 'Preparación',
	verSinPreparacion: 'Esta receta no tiene preparación.',
	botonEditar: 'Editar',
	botonEditarPreparacion: 'Editar preparación',
	botonEditarIngredientes: 'Editar ingredientes',
	botonDuplicar: 'Duplicar receta',
	nombreDeCopia: (nombre: string) => `${nombre} (copia)`,
	duplicada: 'Receta duplicada.',
	errorDuplicar: 'No se pudo duplicar la receta.',
	tituloIngredientesDe: (nombre: string) => `Ingredientes de ${nombre}`,
	tituloExtrasDe: (nombre: string) => `Extras de ${nombre}`,
	tituloPresentacionesDe: (nombre: string) => `Presentaciones de ${nombre}`,
	tituloDatosDe: (nombre: string) => `Datos de ${nombre}`,
	anuncioPiezasFaltan: 'Faltan las piezas por tanda.',
	anuncioCostoIncompleto: 'Costo incompleto.',
	anuncioSinIngredientes: 'Falta agregar ingredientes.',
	anuncioPrecioPieza: (precio: string) => `Precio por pieza ${precio}.`,
	anuncioAgregadaLinea: (nombre: string | null | undefined, cantidad: string, precio: string) =>
		`Se agregó ${nombre ?? 'ingrediente'}, ${cantidad}. ${precio}`,
	anuncioCambiadaLinea: (nombre: string, cantidad: string, precio: string) =>
		`${nombre}, ahora ${cantidad}. ${precio}`,
	anuncioQuitadaLinea: (nombre: string | null | undefined, precio: string) =>
		`Se quitó ${nombre || 'ingrediente faltante'}. ${precio}`,
	anuncioAgregadoExtra: (concepto: string, precio: string) =>
		`Se agregó el extra ${concepto}. ${precio}`,
	anuncioCambiadoExtra: (concepto: string, monto: string, precio: string) =>
		`${concepto}, ahora ${monto}. ${precio}`,
	anuncioQuitadoExtra: (concepto: string | null | undefined, precio: string) =>
		`Se quitó el extra ${concepto ?? 'extra'}. ${precio}`,
	anuncioExtraMarcado: (nombre: string, precio: string) => `Se marcó ${nombre}. ${precio}`,
	anuncioExtraQuitado: (nombre: string, precio: string) => `Se quitó ${nombre}. ${precio}`,
	anuncioRecetaGuardada: (precio: string) => `Receta guardada. ${precio}`,
	eliminarEtiqueta: 'Borrar receta',
	eliminarPregunta: (nombre: string) =>
		`¿Borrar ${nombre} con sus extras propios? Tu lista de ingredientes no cambia.`,
	masTitulo: 'Más',
	valorDecoraciones: 'Empaques, decoraciones y otros',
	datosTitulo: 'Datos de la receta',
	valorFilaIngredientes: (cantidad: number, importe: string) =>
		cantidad === 0
			? 'Ninguno todavía'
			: `${plural(cantidad, 'ingrediente', 'ingredientes')}${importe ? `, ${importe}` : ''}`,
	valorFilaPreparacion: (pasos: number) =>
		pasos === 0 ? 'Sin pasos' : plural(pasos, 'paso', 'pasos'),
	valorFilaExtras: (cantidad: number, importe: string) =>
		cantidad === 0
			? 'Ninguno'
			: `${plural(cantidad, 'extra', 'extras')}${importe ? `, ${importe} por tanda` : ''}`,
	valorFilaCostos: (importe: string, incompleto = false) =>
		incompleto
			? 'Costo incompleto'
			: importe
				? `${TEXTOS_DE_RECETAS.resumenEtiquetaPorPieza} ${importe}`
				: 'Falta agregar ingredientes',
	valorFilaDatos: 'Nombre, piezas y preparación',
	tituloPreparacionDe: (nombre: string) => `Preparación de ${nombre}`,
	tituloCostosDe: (nombre: string) => `Costos de ${nombre}`
};
