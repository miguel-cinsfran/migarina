import { describe, expect, it } from 'vitest';
import {
	horaEnPalabras,
	textoDeEntrega,
	textoDeEntregaConLugar,
	textoDeEntregaLarga
} from './entrega';

const AHORA = new Date(2026, 11, 23, 12).getTime();

function pedido(cambios: Record<string, unknown> = {}) {
	return {
		id: 'p1',
		clienteId: null,
		fechaEntrega: '2026-12-23',
		horaEntrega: '',
		lugarEntrega: '',
		envioCentavos: 0,
		pagos: [],
		notas: '',
		estado: 'pendiente' as const,
		creadoEn: 1,
		entregadoEn: null,
		...cambios
	};
}

describe('horaEnPalabras', () => {
	it('dice la hora en palabras con su parte del día', () => {
		expect(horaEnPalabras('00:15')).toBe('a las 12:15 de la madrugada');
		expect(horaEnPalabras('01:00')).toBe('a la 1:00 de la madrugada');
		expect(horaEnPalabras('05:59')).toBe('a las 5:59 de la madrugada');
		expect(horaEnPalabras('06:00')).toBe('a las 6:00 de la mañana');
		expect(horaEnPalabras('12:00')).toBe('a las 12:00 de la tarde');
		expect(horaEnPalabras('13:00')).toBe('a la 1:00 de la tarde');
		expect(horaEnPalabras('15:30')).toBe('a las 3:30 de la tarde');
		expect(horaEnPalabras('18:59')).toBe('a las 6:59 de la tarde');
		expect(horaEnPalabras('19:00')).toBe('a las 7:00 de la noche');
		expect(horaEnPalabras('23:45')).toBe('a las 11:45 de la noche');
	});
});

describe('textoDeEntrega', () => {
	it('dice la hora en hoy, mañana, fecha y atrasado', () => {
		expect(textoDeEntrega(pedido({ horaEntrega: '15:30' }), AHORA)).toBe(
			'Entrega hoy a las 3:30 de la tarde.'
		);
		expect(
			textoDeEntrega(pedido({ fechaEntrega: '2026-12-24', horaEntrega: '15:30' }), AHORA)
		).toBe('Entrega mañana a las 3:30 de la tarde.');
		expect(
			textoDeEntrega(pedido({ fechaEntrega: '2026-12-26', horaEntrega: '15:30' }), AHORA)
		).toBe('Entrega el sábado 26 de diciembre a las 3:30 de la tarde.');
		expect(
			textoDeEntrega(pedido({ fechaEntrega: '2026-12-20', horaEntrega: '15:30' }), AHORA)
		).toBe('Atrasado, era el 20 de diciembre a las 3:30 de la tarde.');
	});

	it('sin hora dice igual que antes y un entregado no dice la hora', () => {
		expect(textoDeEntrega(pedido(), AHORA)).toBe('Entrega hoy.');
		expect(textoDeEntrega(pedido({ fechaEntrega: '' }), AHORA)).toBe('Sin fecha de entrega.');
		expect(
			textoDeEntrega(
				pedido({ estado: 'entregado', entregadoEn: new Date(2026, 11, 20, 12).getTime() }),
				AHORA
			)
		).toBe('Entregado el 20 de diciembre.');
	});
});

describe('textoDeEntregaConLugar', () => {
	it('agrega el lugar debajo de la entrega y lo omite sin dato', () => {
		expect(textoDeEntregaConLugar(pedido({ lugarEntrega: 'Mercado Central' }), AHORA)).toBe(
			'Entrega hoy. Lugar: Mercado Central.'
		);
		expect(textoDeEntregaConLugar(pedido(), AHORA)).toBe('Entrega hoy.');
	});
});

describe('textoDeEntregaLarga', () => {
	it('agrega la hora a la fecha larga del presupuesto', () => {
		expect(textoDeEntregaLarga(pedido({ fechaEntrega: '2026-12-26', horaEntrega: '15:30' }))).toBe(
			'26 de diciembre de 2026 a las 3:30 de la tarde'
		);
		expect(textoDeEntregaLarga(pedido({ fechaEntrega: '2026-12-26' }))).toBe(
			'26 de diciembre de 2026'
		);
		expect(textoDeEntregaLarga(pedido({ fechaEntrega: '' }))).toBe('');
	});
});
