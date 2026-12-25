import { formatear } from '$lib/dominio/dinero';
import type { Moneda } from '$lib/dominio/tipos';

export const TEXTOS_DE_LISTA_DE_PRECIOS = {
	titulo: 'Lista de precios',
	tituloDe: (nombre: string) => `Lista de precios de ${nombre}`,
	descripcion: 'El precio de venta de tus recetas y mercancías.',
	cargando: 'Cargando precios.',
	recetasTitulo: 'Recetas',
	mercanciasTitulo: 'Mercancías',
	lineaReceta: (nombre: string, precio: string) => `${nombre}: ${precio} por pieza`,
	lineaPresentacion: (nombre: string, presentacion: string, precio: string) =>
		`${nombre}, ${presentacion}: ${precio}`,
	lineaMercancia: (nombre: string, precio: string) => `${nombre}: ${precio} por unidad`,
	vacia:
		'No hay precios todavía. Aparecen al cargar recetas con ingredientes o mercancías con compras.',
	botonCompartir: 'Compartir lista de precios',
	copiada: 'Lista de precios copiada.',
	errorCompartir: 'No se pudo compartir la lista de precios.',
	textoParaCompartir: (
		filas: {
			recetas: {
				nombre: string;
				precioCentavos: number | null;
				presentaciones?: { nombre: string; precioCentavos: number }[];
			}[];
			mercancias: { nombre: string; precioCentavos: number }[];
		},
		moneda: Moneda,
		nombreNegocio?: string
	): string => {
		const renglones: string[] = [
			nombreNegocio?.trim()
				? TEXTOS_DE_LISTA_DE_PRECIOS.tituloDe(nombreNegocio.trim())
				: TEXTOS_DE_LISTA_DE_PRECIOS.titulo
		];
		for (const receta of filas.recetas) {
			if (receta.precioCentavos !== null)
				renglones.push(
					TEXTOS_DE_LISTA_DE_PRECIOS.lineaReceta(
						receta.nombre,
						formatear(receta.precioCentavos, moneda)
					)
				);
			for (const presentacion of receta.presentaciones ?? []) {
				renglones.push(
					TEXTOS_DE_LISTA_DE_PRECIOS.lineaPresentacion(
						receta.nombre,
						presentacion.nombre,
						formatear(presentacion.precioCentavos, moneda)
					)
				);
			}
		}
		for (const mercancia of filas.mercancias) {
			renglones.push(
				TEXTOS_DE_LISTA_DE_PRECIOS.lineaMercancia(
					mercancia.nombre,
					formatear(mercancia.precioCentavos, moneda)
				)
			);
		}
		return renglones.join('\n');
	}
};
