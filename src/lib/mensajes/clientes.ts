import { plural } from './plural';

export const TEXTOS_DE_CLIENTES = {
	titulo: 'Clientes',
	descripcion: 'Quienes te encargan, con su teléfono.',
	cargando: 'Cargando clientes.',
	agregarTitulo: 'Agregar cliente',
	botonEditarDatos: 'Editar datos del cliente',
	tituloDatosDe: (nombre: string) => `Datos de ${nombre}`,
	telefonoDe: (telefono: string) => `Teléfono: ${telefono}`,
	faltaCobrar: (importe: string) => `Falta cobrar: ${importe}.`,
	botonGuardar: 'Guardar cliente',
	etiquetaTelefono: 'Teléfono, opcional',
	etiquetaPais: 'País',
	botonLlamar: 'Llamar',
	botonEscribirWhatsApp: 'Escribir por WhatsApp',
	botonMandarPorWhatsApp: 'Mandar por WhatsApp',
	errorNombre: 'Escribe el nombre del cliente',
	errorNombreRepetido: 'Ya hay un cliente con ese nombre. Elígelo en la lista o escribe otro.',
	listaTitulo: 'Clientes guardados',
	listaVacia: 'No hay clientes.',
	ficha: (nombre: string, telefono: string) => `${nombre}, ${telefono}`,
	guardado: 'Cliente guardado.',
	eliminarEtiqueta: 'Borrar cliente',
	eliminarPregunta: (nombre: string) => `¿Borrar ${nombre}?`,
	eliminarBloqueo: (nombre: string, cantidad: number) =>
		`${nombre} no se puede borrar porque tiene ${plural(cantidad, 'pedido', 'pedidos')}. ${
			cantidad === 1 ? 'Bórralo o cámbiale el cliente.' : 'Bórralos o cámbiales el cliente.'
		}`,
	noEncontradoTitulo: 'Cliente no encontrado',
	noEncontradoTexto: 'El cliente que buscas no existe.',
	detalleTituloDefecto: 'Cliente',
	pedidosTitulo: 'Pedidos',
	sinPedidos: 'Este cliente no tiene pedidos.'
};
