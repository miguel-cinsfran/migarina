const ESPACIO_QUE_NO_CORTA = '\u00a0';

export const TEXTOS_DE_FILAS_DE_PEDIDOS = {
	faltaCobrar: 'falta cobrar',
	total: 'total',
	enTotal: 'En total',
	cobrado: 'cobrado',
	sinFecha: 'Sin fecha de entrega',
	sinHora: 'Sin hora',
	entregado: (fecha: string) => `Entregado el ${fecha}`,
	atrasado: (dia: string) => `Era el ${dia}`,
	manana: (hora: string) => (hora ? `Mañana, ${hora}` : 'Mañana'),
	otroDia: (dia: string, hora: string) => {
		const conMayuscula = dia.charAt(0).toUpperCase() + dia.slice(1);
		return hora ? `${conMayuscula}, ${hora}` : conMayuscula;
	},
	hora: (hora: string, deManana: boolean) =>
		`${hora}${ESPACIO_QUE_NO_CORTA}${deManana ? 'a.' : 'p.'}${ESPACIO_QUE_NO_CORTA}m.`
};
