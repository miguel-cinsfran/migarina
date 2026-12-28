export const TEXTOS_DE_FICHA_DE_PEDIDO = {
	camposVacios: 'Los campos vacíos se pueden completar después.',
	etiquetaCobrado: 'Cobrado',
	etiquetaEnvio: 'Envío',
	etiquetaGanancia: 'Ganancia',
	lineaSinTotal: (cantidad: number, nombre: string, precio: string) =>
		`${cantidad} ${nombre} a ${precio}`
};
