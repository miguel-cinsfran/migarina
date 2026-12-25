const DIAS_POR_SEMANA = 7;

function aIso(fecha: Date): string {
	const año = fecha.getFullYear();
	const mes = String(fecha.getMonth() + 1).padStart(2, '0');
	const día = String(fecha.getDate()).padStart(2, '0');
	return `${año}-${mes}-${día}`;
}

function diaLocal(ms: number): number {
	const fecha = new Date(ms);
	return Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate());
}

export function fechaSiguiente(fechaEntrega: string, cada: 1 | 2, entregadoEn: number): string {
	const [año, mes, día] = fechaEntrega.split('-').map(Number);
	const dias = DIAS_POR_SEMANA * cada;
	const limite = diaLocal(entregadoEn);
	let resultado = new Date(año, mes - 1, día + dias);
	while (diaLocal(resultado.getTime()) <= limite) {
		resultado = new Date(resultado.getFullYear(), resultado.getMonth(), resultado.getDate() + dias);
	}
	return aIso(resultado);
}
