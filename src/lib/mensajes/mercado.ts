import type { MercanciaDePedido } from '$lib/datos/consultas/mercado';
import { aCentavos, formatear } from '$lib/dominio/dinero';
import type { NecesidadesDeCompra } from '$lib/dominio/mercado';
import { textoDeCantidadDeFamilia } from '$lib/dominio/recetario';
import type { FamiliaUnidad, Moneda } from '$lib/dominio/tipos';
import { plural } from './plural';

const unidadesEnCasa: Record<FamiliaUnidad, string> = {
	peso: 'gramos',
	volumen: 'mililitros',
	conteo: 'unidades'
};

const listaEnEspanol = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

function textoDeTandas(n: number): string {
	if (n === 0.5) return 'media tanda';
	return `${String(n)} ${n === 1 ? 'tanda' : 'tandas'}`;
}

function textoDeMercadoParaCompartir(
	resultado: NecesidadesDeCompra,
	moneda: Moneda,
	mercancias: MercanciaDePedido[]
): string {
	const renglones: string[] = [TEXTOS_DE_MERCADO.titulo];
	for (const item of resultado.items) {
		renglones.push(
			TEXTOS_DE_MERCADO.lineaParaCompartir(
				item.nombre,
				textoDeCantidadDeFamilia(item.cantidad, item.familia)
			)
		);
	}
	if (resultado.items.length > 0 || mercancias.length === 0) {
		renglones.push(
			TEXTOS_DE_MERCADO.totalParaCompartir(formatear(aCentavos(resultado.totalCc), moneda))
		);
	}
	for (const mercancia of mercancias) {
		renglones.push(
			TEXTOS_DE_MERCADO.lineaDeMercanciaParaCompartir(mercancia.cantidad, mercancia.nombre)
		);
	}
	return renglones.join('\n');
}

export const TEXTOS_DE_MERCADO = {
	titulo: 'Lista del mercado',
	descripcion: 'Elige cuántas tandas vas a hacer de cada receta.',
	cargando: 'Cargando recetas.',
	etiquetaFormulario: 'Tandas por receta',
	etiquetaTandasDe: (nombre: string) => `Tandas de ${nombre}`,
	piezasPorTanda: (piezas: number) => `${plural(piezas, 'pieza', 'piezas')} por tanda.`,
	errorTandas: 'Escribe un número de tandas válido',
	botonCalcular: 'Calcular lista',
	sinRecetas: 'No hay recetas. Agrega una en la sección Recetas.',
	botonPendientes: 'Usar los pedidos pendientes',
	tandas: (n: number) => textoDeTandas(n),
	tandasParaCampo: (n: number) => String(n),
	tandasDePendientes: (detalles: { nombre: string; tandas: number }[]) => {
		const partes = detalles.map((detalle) => `${detalle.nombre}, ${textoDeTandas(detalle.tandas)}`);
		if (partes.length === 1) return `Tandas de los pedidos pendientes: ${partes[0]}.`;
		const ultima = partes[partes.length - 1];
		return `Tandas de los pedidos pendientes: ${partes.slice(0, -1).join(', ')} y ${ultima}.`;
	},
	sinPendientes: 'Los pedidos pendientes no llevan productos.',
	queComprar: 'Qué comprar',
	lineaDeCompra: (nombre: string, cantidad: string, costo: string) =>
		`${nombre}: ${cantidad}, unos ${costo}.`,
	lineaDeMercancia: (cantidad: number, nombre: string) =>
		`De los pedidos, además: ${cantidad} ${nombre}.`,
	totalEstimado: (total: string) => `Total estimado: ${total}.`,
	avisoFaltantes: 'Algunas recetas usan ingredientes que ya no existen.',
	listaVacia: 'Elige al menos una receta con tandas.',
	botonCompartir: 'Compartir lista',
	listaCopiada: 'Lista copiada.',
	errorCompartir: 'No se pudo compartir la lista.',
	progreso: (restantes: number, total: number) =>
		restantes === 1 ? `Falta ${restantes} de ${total}.` : `Faltan ${restantes} de ${total}.`,
	yaEstaTodo: 'Ya está todo.',
	alcanzaConLoQueHay: (nombres: string[]) =>
		`Alcanza con lo que hay: ${listaEnEspanol.format(nombres)}.`,
	loQueYaHay: 'Lo que ya hay',
	valorLoQueYaHay: (cantidad: number) =>
		cantidad === 0 ? 'Nada' : `${plural(cantidad, 'ingrediente', 'ingredientes')}`,
	botonCambiarTandas: 'Cambiar las tandas',
	botonEmpezarOtra: 'Empezar otra lista',
	preguntaOtraLista: '¿Empezar otra lista? Se borra lo marcado y lo que ya hay.',
	botonSiEmpezar: 'Empezar otra',
	tituloEnCasa: 'Lo que ya hay',
	etiquetaEnCasa: (nombre: string, familia: FamiliaUnidad) =>
		`${nombre}, en ${unidadesEnCasa[familia] ?? 'gramos'}`,
	ayudaHacenFalta: (cantidad: string) => `Hacen falta ${cantidad}.`,
	botonGuardar: 'Guardar',
	avisoListaActualizada: 'Lista actualizada.',
	sinListaEmpezada: 'No hay una lista empezada.',
	sinIngredientesEnCasa: 'La lista no lleva ingredientes.',
	errorCantidadValida: 'Escribe una cantidad válida',
	lineaParaCompartir: (nombre: string, cantidad: string) => `${nombre}: ${cantidad}`,
	lineaDeMercanciaParaCompartir: (cantidad: number, nombre: string) =>
		`De los pedidos, además: ${cantidad} ${nombre}`,
	totalParaCompartir: (total: string) => `Total estimado: ${total}`,
	textoParaCompartir: (
		resultado: NecesidadesDeCompra,
		moneda: Moneda,
		mercancias: MercanciaDePedido[] = []
	) => textoDeMercadoParaCompartir(resultado, moneda, mercancias)
};
