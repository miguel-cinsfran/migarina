import { plural } from './plural';

export const TEXTOS_DE_DECORACIONES = {
	titulo: 'Extras guardados',
	descripcion: 'Lo que se usa en varias recetas, con su precio por pieza.',
	cargando: 'Cargando extras.',
	listaVacia: 'No hay extras guardados.',
	agregarTitulo: 'Agregar extra',
	botonAgregar: 'Agregar extra',
	etiquetaPrecio: 'Precio por pieza',
	botonGuardar: 'Guardar extra',
	errorNombre: 'Escribe el nombre del extra',
	ficha: (nombre: string, precio: string) => `${nombre}, ${precio} por pieza`,
	detallePrecio: (precio: string) => `${precio} por pieza.`,
	precioPorPieza: (precio: string) => `Precio por pieza: ${precio}`,
	recetasQueLlevanTitulo: 'Recetas que lo llevan',
	valorRecetas: (cantidad: number) =>
		cantidad === 0 ? 'Ninguna' : plural(cantidad, 'receta', 'recetas'),
	tituloRecetasDe: (nombre: string) => `Recetas con ${nombre}`,
	vacioRecetas: (nombre: string) => `Ninguna receta lleva ${nombre}.`,
	rinde: (piezas: number) => `Rinde ${plural(piezas, 'pieza', 'piezas')}`,
	noEncontradoTitulo: 'Extra no encontrado',
	noEncontradoTexto: 'El extra que buscas no existe.',
	detalleTituloDefecto: 'Extra',
	botonEditarDatos: 'Editar datos del extra',
	tituloDatosDe: (nombre: string) => `Datos de ${nombre}`,
	eliminarEtiqueta: 'Borrar extra',
	eliminarPregunta: (nombre: string) => `¿Borrar ${nombre}?`,
	eliminarBloqueo: (nombre: string, recetas: string[]) =>
		`${nombre} no se puede borrar porque lo usan estas recetas: ` +
		`${recetas.join(', ')}. Quítalo primero de esas recetas.`
};
