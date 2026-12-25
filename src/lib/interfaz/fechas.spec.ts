import { afterEach, describe, expect, it, vi } from 'vitest';
import { cuandoSeEntrega, fechaCorta, fechaDeEntregaLarga, fechaLarga, mesLargo } from './fechas';

describe('fechaDeEntregaLarga', () => {
	it('lee el 3 de octubre como fecha local y no lo corre un día', () => {
		expect(fechaDeEntregaLarga('2026-10-03')).toBe('3 de octubre de 2026');
	});

	it('lee el 1 de enero como fecha local y no lo corre un día', () => {
		expect(fechaDeEntregaLarga('2026-01-01')).toBe('1 de enero de 2026');
	});

	it('devuelve vacío con fecha vacía', () => {
		expect(fechaDeEntregaLarga('')).toBe('');
	});
});

describe('fechaLarga', () => {
	it('devuelve el 3 de octubre de 2026 en palabras', () => {
		expect(fechaLarga(new Date(2026, 9, 3).getTime())).toBe('3 de octubre de 2026');
	});

	it('devuelve el 1 de enero de 2026 en palabras', () => {
		expect(fechaLarga(new Date(2026, 0, 1).getTime())).toBe('1 de enero de 2026');
	});

	it('reusa el formateador de fecha larga', () => {
		const DateTimeFormat = Intl.DateTimeFormat;
		const constructor = vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(function (
			...argumentos: ConstructorParameters<typeof DateTimeFormat>
		) {
			return new DateTimeFormat(...argumentos);
		});
		const ms = new Date(2026, 9, 3).getTime();
		fechaLarga(ms);
		fechaLarga(ms);
		fechaLarga(ms);
		expect(constructor).not.toHaveBeenCalled();
	});

	afterEach(() => {
		vi.restoreAllMocks();
	});
});

describe('cuandoSeEntrega', () => {
	it('dice hoy aunque sean las 23:59', () => {
		const ahora = new Date(2026, 8, 28, 23, 59).getTime();
		expect(cuandoSeEntrega('2026-09-28', ahora)).toEqual({
			momento: 'hoy',
			dia: '28 de septiembre'
		});
	});

	it('dice mañana aunque sean las 0:01', () => {
		const ahora = new Date(2026, 8, 28, 0, 1).getTime();
		expect(cuandoSeEntrega('2026-09-29', ahora)).toEqual({
			momento: 'manana',
			dia: '29 de septiembre'
		});
	});

	it('dice atrasado y de cuándo era para ayer', () => {
		const ahora = new Date(2026, 8, 28, 12, 0).getTime();
		expect(cuandoSeEntrega('2026-09-27', ahora)).toEqual({
			momento: 'atrasado',
			dia: '27 de septiembre'
		});
	});

	it('da el día de la semana cuando faltan 6 días', () => {
		const ahora = new Date(2026, 8, 28, 23, 59).getTime();
		expect(cuandoSeEntrega('2026-10-04', ahora)).toEqual({
			momento: 'fecha',
			dia: 'domingo 4 de octubre'
		});
	});

	it('no da el día de la semana cuando faltan 7 días', () => {
		const ahora = new Date(2026, 8, 28, 23, 59).getTime();
		expect(cuandoSeEntrega('2026-10-05', ahora)).toEqual({
			momento: 'fecha',
			dia: '5 de octubre'
		});
	});

	it('no dice el año si es el actual y lo dice si es el siguiente', () => {
		const ahora = new Date(2026, 8, 28, 12, 0).getTime();
		expect(cuandoSeEntrega('2026-12-25', ahora)).toEqual({
			momento: 'fecha',
			dia: '25 de diciembre'
		});
		expect(cuandoSeEntrega('2027-12-25', ahora)).toEqual({
			momento: 'fecha',
			dia: '25 de diciembre de 2027'
		});
	});

	it('del 31 de diciembre al 1 de enero dice mañana con el año nuevo', () => {
		const ahora = new Date(2026, 11, 31, 23, 59).getTime();
		expect(cuandoSeEntrega('2027-01-01', ahora)).toEqual({
			momento: 'manana',
			dia: '1 de enero de 2027'
		});
	});

	it('del 1 de enero al 31 de diciembre dice atrasado con el año anterior', () => {
		const ahora = new Date(2027, 0, 1, 0, 1).getTime();
		expect(cuandoSeEntrega('2026-12-31', ahora)).toEqual({
			momento: 'atrasado',
			dia: '31 de diciembre de 2026'
		});
	});
});

describe('fechaCorta', () => {
	it('deja fuera el año cuando es el actual', () => {
		const ahora = new Date(2026, 8, 28, 12, 0).getTime();
		expect(fechaCorta(new Date(2026, 8, 28).getTime(), ahora)).toBe('28 de septiembre');
	});

	it('incluye el año cuando no es el actual', () => {
		const ahora = new Date(2026, 8, 28, 12, 0).getTime();
		expect(fechaCorta(new Date(2025, 8, 28).getTime(), ahora)).toBe('28 de septiembre de 2025');
	});
});

describe('mesLargo', () => {
	const ahora = new Date(2026, 8, 28, 12, 0).getTime();

	it('da el mes solo cuando es del año actual', () => {
		expect(mesLargo('2026-11', ahora)).toBe('Noviembre');
	});

	it('agrega el año cuando es de otro año', () => {
		expect(mesLargo('2025-11', ahora)).toBe('Noviembre de 2025');
	});

	it('devuelve vacío con un mes mal escrito', () => {
		expect(mesLargo('2026-13', ahora)).toBe('');
		expect(mesLargo('noviembre', ahora)).toBe('');
	});
});
