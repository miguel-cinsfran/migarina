const formateadorLargo = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long' });
const formateadorSemana = new Intl.DateTimeFormat('es-MX', { weekday: 'long' });
const formateadorMes = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long' });
const formateadorDelMes = new Intl.DateTimeFormat('es-MX', { month: 'long' });
const MILISEGUNDOS_POR_DIA = 86400000;
const MES_VALIDO = /^\d{4}-(0[1-9]|1[0-2])$/;

export type MomentoDeEntrega = 'hoy' | 'manana' | 'atrasado' | 'fecha';

// Las fechas de entrega se guardan como 'AAAA-MM-DD' y se leen como fecha
// local: new Date('2026-10-03') cae en UTC y en América muestra el día anterior.
export function fechaLarga(ms: number): string {
	return formateadorLargo.format(new Date(ms));
}

export function fechaDeEntregaLarga(iso: string): string {
	if (iso === '') return '';
	const [anio, mes, dia] = iso.split('-').map(Number);
	return fechaLarga(new Date(anio, mes - 1, dia).getTime());
}

function diaLocal(fecha: Date): number {
	return Date.UTC(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()) / MILISEGUNDOS_POR_DIA;
}

function enPalabras(fecha: Date, anioActual: number, conSemana: boolean): string {
	const base = conSemana
		? `${formateadorSemana.format(fecha)} ${formateadorMes.format(fecha)}`
		: formateadorMes.format(fecha);
	return fecha.getFullYear() === anioActual ? base : `${base} de ${fecha.getFullYear()}`;
}

export function fechaCorta(ms: number, ahora: number): string {
	return enPalabras(new Date(ms), new Date(ahora).getFullYear(), false);
}

export function mesLargo(mes: string, ahora: number): string {
	if (!MES_VALIDO.test(mes)) return '';
	const [anio, numeroMes] = mes.split('-').map(Number);
	const fecha = new Date(anio, numeroMes - 1, 1);
	const formateado = formateadorDelMes.format(fecha);
	const nombre = formateado.charAt(0).toUpperCase() + formateado.slice(1);
	return anio === new Date(ahora).getFullYear() ? nombre : `${nombre} de ${anio}`;
}

// La diferencia se cuenta entre días locales en UTC para que ni la hora ni el
// cambio de horario muevan el día de la entrega.
export function cuandoSeEntrega(
	iso: string,
	ahora: number
): { momento: MomentoDeEntrega; dia: string } {
	const [anio, mes, dia] = iso.split('-').map(Number);
	const fecha = new Date(anio, mes - 1, dia);
	const actual = new Date(ahora);
	const diferencia = diaLocal(fecha) - diaLocal(actual);
	const momento: MomentoDeEntrega =
		diferencia === 0 ? 'hoy' : diferencia === 1 ? 'manana' : diferencia < 0 ? 'atrasado' : 'fecha';
	return {
		momento,
		dia: enPalabras(fecha, actual.getFullYear(), diferencia >= 2 && diferencia <= 6)
	};
}
