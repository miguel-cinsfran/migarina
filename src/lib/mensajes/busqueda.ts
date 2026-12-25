import { plural } from './plural';

export const TEXTOS_DE_BUSQUEDA = {
	ingredientes: {
		etiqueta: 'Buscar ingrediente',
		cantidad: (n: number) => plural(n, 'ingrediente', 'ingredientes') + '.',
		sinResultados: (consulta: string) => `Ningún ingrediente coincide con ${consulta}.`
	},
	recetas: {
		etiqueta: 'Buscar receta',
		cantidad: (n: number) => plural(n, 'receta', 'recetas') + '.',
		sinResultados: (consulta: string) => `Ninguna receta coincide con ${consulta}.`
	},
	mercancias: {
		etiqueta: 'Buscar mercancía',
		cantidad: (n: number) => plural(n, 'mercancía', 'mercancías') + '.',
		sinResultados: (consulta: string) => `Ninguna mercancía coincide con ${consulta}.`
	},
	clientes: {
		etiqueta: 'Buscar cliente',
		cantidad: (n: number) => plural(n, 'cliente', 'clientes') + '.',
		sinResultados: (consulta: string) => `Ningún cliente coincide con ${consulta}.`
	},
	pedidos: {
		etiqueta: 'Buscar por cliente',
		cantidad: (n: number) => plural(n, 'pedido', 'pedidos') + '.',
		sinResultados: (consulta: string) => `Ningún pedido coincide con ${consulta}.`
	}
};
