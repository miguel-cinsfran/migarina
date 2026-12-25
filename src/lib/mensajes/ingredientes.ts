import { aCentavos, formatear } from '$lib/dominio/dinero';
import type { ImpactoDePrecio } from '$lib/datos/consultas';
import { textoDeCantidadDeFamilia } from '$lib/dominio/recetario';
import type { FamiliaUnidad, Moneda } from '$lib/dominio/tipos';
import { plural } from './plural';

// La unidad de compra en singular o plural, según la cantidad.
function unidadDeCompra(familia: FamiliaUnidad, cantidad: number): string {
	return textoDeCantidadDeFamilia(cantidad, familia);
}

// El aviso que sigue a anotar un precio: cuánto cambió por unidad y cómo
// quedan las recetas que usan ese ingrediente. Las que no cambian no se
// nombran.
function textoDeAvisoDePrecio(impacto: ImpactoDePrecio, moneda: Moneda): string {
	const frases: string[] = [];
	const antes = formatear(impacto.antes.precioCentavos, moneda);
	const despues = formatear(impacto.despues.precioCentavos, moneda);
	if (impacto.porciento === 0) {
		frases.push(
			`${impacto.nombre} sigue al mismo precio: ${despues} por ${unidadDeCompra(impacto.familia, impacto.despues.cantidadBase)}.`
		);
	} else {
		const verbo = impacto.porciento > 0 ? 'subió' : 'bajó';
		const magnitud = `${Math.abs(impacto.porciento)} %`;
		if (impacto.antes.cantidadBase === impacto.despues.cantidadBase) {
			frases.push(
				`${impacto.nombre} ${verbo} ${magnitud}: de ${antes} a ${despues} por ${unidadDeCompra(impacto.familia, impacto.despues.cantidadBase)}.`
			);
		} else {
			frases.push(
				`${impacto.nombre} ${verbo} ${magnitud}: de ${antes} por ${unidadDeCompra(impacto.familia, impacto.antes.cantidadBase)} a ${despues} por ${unidadDeCompra(impacto.familia, impacto.despues.cantidadBase)}.`
			);
		}
	}
	for (const receta of impacto.recetas) {
		if (receta.precioFijo) {
			const precio = formatear(receta.precioDespuesCentavos, moneda);
			if (receta.gananciaDespuesCc === null) continue;
			const centavos = aCentavos(receta.gananciaDespuesCc);
			if (centavos === 0) {
				frases.push(`${receta.nombre} sigue a ${precio} y no deja ganancia.`);
			} else if (centavos < 0) {
				frases.push(
					`${receta.nombre} se vende a ${precio} y pierde ${formatear(-centavos, moneda)} por pieza.`
				);
			} else {
				frases.push(
					`${receta.nombre} sigue a ${precio} y ahora deja ${formatear(centavos, moneda)} por pieza.`
				);
			}
			continue;
		}
		if (receta.precioAntesCentavos === receta.precioDespuesCentavos) continue;
		frases.push(
			`${receta.nombre} pasa de ${formatear(receta.precioAntesCentavos, moneda)} a ${formatear(receta.precioDespuesCentavos, moneda)} por pieza.`
		);
	}
	return frases.join(' ');
}

export const TEXTOS_DE_INGREDIENTES = {
	unidadPeso: 'gramos',
	unidadVolumen: 'mililitros',
	unidadConteo: 'unidades',
	descripcion: 'Anota lo que compras y cuánto pagaste.',
	cargando: 'Cargando ingredientes.',
	historialCargando: 'Cargando historial.',
	avisoPrecio: (impacto: ImpactoDePrecio, moneda: Moneda) => textoDeAvisoDePrecio(impacto, moneda),
	formTitulo: 'Agregar ingrediente',
	formEtiquetaUnidad: 'Unidad de compra',
	opcionPeso: 'Peso, en gramos',
	opcionVolumen: 'Volumen, en mililitros',
	opcionConteo: 'Cantidad, en unidades',
	etiquetaCantidad: (unidad: string) => `Cantidad comprada, en ${unidad}`,
	etiquetaPrecio: 'Precio pagado',
	botonGuardar: 'Guardar ingrediente',
	errorNombre: 'Escribe el nombre del ingrediente',
	errorNombreVacio: 'Escribe un nombre',
	listaTitulo: 'Ingredientes guardados',
	listaVacia: 'No hay ingredientes.',
	ficha: (nombre: string, precio: string, cantidad: string) =>
		`${nombre}, ${precio} por ${cantidad}`,
	fichaDetalle: (precio: string, cantidad: string) => `${precio} por ${cantidad}.`,
	anotarPrecio: 'Anotar precio',
	anotarTitulo: 'Anotar precio nuevo',
	botonGuardarPrecio: 'Guardar precio',
	detalleTituloDefecto: 'Ingrediente',
	noEncontradoTitulo: 'Ingrediente no encontrado',
	noEncontradoTexto: 'El ingrediente que buscas no existe.',
	precioActual: (precio: string, cantidad: string) => `Precio actual: ${precio} por ${cantidad}`,
	botonCambiarNombre: 'Cambiar nombre',
	tituloNombreDe: (nombre: string) => `Nombre de ${nombre}`,
	formNombreBoton: 'Guardar nombre',
	nombreGuardado: 'Nombre guardado.',
	historialTitulo: 'Historial de precios',
	historialVacio: 'El historial está vacío.',
	lineaHistorial: (fecha: string, precio: string, cantidad: string) =>
		`${fecha}: ${precio} por ${cantidad}`,
	recetasQueLlevanTitulo: 'Recetas que lo llevan',
	valorRecetas: (cantidad: number) =>
		cantidad === 0 ? 'Ninguna' : plural(cantidad, 'receta', 'recetas'),
	valorPrecios: (cantidad: number) =>
		cantidad === 0 ? 'Ninguno' : plural(cantidad, 'precio', 'precios'),
	tituloRecetasDe: (nombre: string) => `Recetas con ${nombre}`,
	vacioRecetas: (nombre: string) => `Ninguna receta lleva ${nombre}.`,
	tituloPreciosDe: (nombre: string) => `Precios de ${nombre}`,
	quitarPrecioDel: (fecha: string) => `Quitar el precio del ${fecha}`,
	preguntaQuitarPrecio: (fecha: string) =>
		`¿Quitar el precio del ${fecha}? No se puede volver a cargar con esa fecha.`,
	avisoPrecioCorregido: 'Precio corregido.',
	avisoPrecioQuitado: 'Precio quitado.',
	eliminarEtiqueta: 'Borrar ingrediente',
	eliminarPregunta: (nombre: string) =>
		`¿Borrar ${nombre}? Se borra también su historial de precios.`,
	eliminarBloqueo: (nombre: string, usos: string[]) =>
		`${nombre} no se puede borrar porque lo usan estas recetas: ${usos.join(', ')}. Quítalo primero de esas recetas.`
};
