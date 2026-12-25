export const TEXTOS_DE_COMPRAS = {
	valorMercado: 'Lo que falta para hacer tus recetas',
	valorIngredientes: (n: number) => (n === 0 ? 'Ninguno todavía' : `${n} con su precio`),
	valorMercancias: (n: number) => (n === 0 ? 'Ninguna todavía' : `${n} para revender`),
	cargando: 'Cargando compras.'
};
