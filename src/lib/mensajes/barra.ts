export const TEXTOS_DE_BARRA = {
	nombres: {
		inicio: 'Inicio',
		pedidos: 'Pedidos',
		ingredientes: 'Ingredientes',
		recetas: 'Recetas',
		mercancias: 'Mercancías',
		compras: 'Compras',
		ajustes: 'Configuración'
	},
	etiquetaSecciones: 'Secciones',
	descripcionPestana: 'pestaña',
	nombrePestana: (nombre: string, seleccionada: boolean) =>
		seleccionada ? `${nombre}, seleccionada` : nombre
};
