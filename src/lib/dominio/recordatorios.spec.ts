import { describe, expect, it } from 'vitest';
import {
	completarRecordatorios,
	programarRecordatorios,
	type PedidoParaRecordatorio,
	type RecordatoriosAjustes
} from './recordatorios';

// Las fechas se arman con el constructor local: con new Date('AAAA-MM-DD')
// el día cae en UTC y la prueba cambiaría según la zona del equipo.
function ms(anio: number, mes: number, dia: number, hora = 9, minuto = 0): number {
	return new Date(anio, mes - 1, dia, hora, minuto, 0, 0).getTime();
}

function pedido(cambios: Partial<PedidoParaRecordatorio> = {}): PedidoParaRecordatorio {
	return {
		id: 'p1',
		nombreCliente: 'Alba',
		fechaEntrega: '2026-03-11',
		horaEntrega: '',
		estado: 'pendiente',
		saldoCentavos: 0,
		...cambios
	};
}

const apagados: RecordatoriosAjustes = { entregas: false, cobros: false, respaldo: false };

function solo(clave: keyof RecordatoriosAjustes): RecordatoriosAjustes {
	return { ...apagados, [clave]: true };
}

function entregado(saldoCentavos: number, id = 'c1'): PedidoParaRecordatorio {
	return pedido({ id, estado: 'entregado', saldoCentavos });
}

describe('programarRecordatorios', () => {
	it('avisa el día anterior y el mismo día de la entrega', () => {
		const avisos = programarRecordatorios([pedido()], solo('entregas'), ms(2026, 3, 10, 8));
		expect(avisos).toEqual([
			{
				id: 1,
				clave: 'entrega:p1:manana',
				fecha: ms(2026, 3, 10, 9),
				tipo: 'entrega',
				pedidoId: 'p1',
				nombreCliente: 'Alba',
				horaEntrega: '',
				momento: 'manana'
			},
			{
				id: 2,
				clave: 'entrega:p1:hoy',
				fecha: ms(2026, 3, 11, 9),
				tipo: 'entrega',
				pedidoId: 'p1',
				nombreCliente: 'Alba',
				horaEntrega: '',
				momento: 'hoy'
			}
		]);
	});

	it('el aviso de hoy sale una hora antes si la entrega es a las 10 o antes, sin anteponer al día', () => {
		const ahora = ms(2026, 3, 10, 8);
		const temprano = programarRecordatorios(
			[pedido({ id: 'tarde', horaEntrega: '08:00' })],
			solo('entregas'),
			ahora
		);
		const medianoche = programarRecordatorios(
			[pedido({ id: 'noche', horaEntrega: '00:30' })],
			solo('entregas'),
			ahora
		);
		const porLaTarde = programarRecordatorios(
			[pedido({ id: 'dia', horaEntrega: '15:30' })],
			solo('entregas'),
			ahora
		);
		expect(temprano.find((aviso) => aviso.clave === 'entrega:tarde:hoy')).toMatchObject({
			fecha: ms(2026, 3, 11, 7),
			horaEntrega: '08:00'
		});
		expect(medianoche.find((aviso) => aviso.clave === 'entrega:noche:hoy')).toMatchObject({
			fecha: ms(2026, 3, 11, 0),
			horaEntrega: '00:30'
		});
		expect(porLaTarde.find((aviso) => aviso.clave === 'entrega:dia:hoy')).toMatchObject({
			fecha: ms(2026, 3, 11, 9),
			horaEntrega: '15:30'
		});
		expect(porLaTarde.find((aviso) => aviso.clave === 'entrega:dia:manana')).toMatchObject({
			fecha: ms(2026, 3, 10, 9),
			horaEntrega: '15:30'
		});
	});

	it('el límite del aviso de hoy está en las 10:00 exactas', () => {
		const ahora = ms(2026, 3, 10, 8);
		const casos = [
			['10:00', ms(2026, 3, 11, 9)],
			['10:01', ms(2026, 3, 11, 9)],
			['10:30', ms(2026, 3, 11, 9)],
			['01:15', ms(2026, 3, 11, 0, 15)]
		] as const;
		for (const [hora, esperado] of casos) {
			const avisos = programarRecordatorios(
				[pedido({ horaEntrega: hora })],
				solo('entregas'),
				ahora
			);
			expect(avisos.find((aviso) => aviso.clave === 'entrega:p1:hoy')?.fecha, hora).toBe(esperado);
		}
	});

	it('elige los primeros diez pedidos del mismo día por hora, con los sin hora al final', () => {
		const pedidos = Array.from({ length: 11 }, (_, indice) =>
			pedido({
				id: `h${indice}`,
				horaEntrega: indice === 10 ? '' : `${String(9 + indice).padStart(2, '0')}:00`
			})
		);
		const avisos = programarRecordatorios(pedidos, solo('entregas'), ms(2026, 3, 10, 8));
		const elegidos = [
			...new Set(
				avisos
					.map((aviso) => aviso.clave)
					.filter((clave) => clave.startsWith('entrega:') && clave.endsWith(':manana'))
					.map((clave) => clave.split(':')[1])
			)
		];
		expect(elegidos).toEqual(['h0', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'h7', 'h8', 'h9']);
	});

	it('descarta el aviso del día anterior cuando ya pasaron las 9', () => {
		const avisos = programarRecordatorios([pedido()], solo('entregas'), ms(2026, 3, 10, 10));
		expect(avisos.map((aviso) => aviso.clave)).toEqual(['entrega:p1:hoy']);
		expect(avisos[0].id).toBe(1);
	});

	it('no avisa entregas con fecha pasada, vacía o inválida', () => {
		const ahora = ms(2026, 3, 10, 8);
		const pasada = [pedido({ fechaEntrega: '2026-03-09' })];
		const sinFecha = [pedido({ fechaEntrega: '' }), pedido({ fechaEntrega: '10/03/2026' })];
		expect(programarRecordatorios(pasada, solo('entregas'), ahora)).toEqual([]);
		expect(programarRecordatorios(sinFecha, solo('entregas'), ahora)).toEqual([]);
	});

	it('diez pedidos atrasados no quitan el lugar a uno que viene', () => {
		const atrasados = Array.from({ length: 10 }, (_, indice) =>
			pedido({
				id: `a${indice}`,
				fechaEntrega: `2026-03-${String(indice + 1).padStart(2, '0')}`
			})
		);
		const futuro = pedido({ id: 'futuro', fechaEntrega: '2026-03-13' });
		const ahora = ms(2026, 3, 10, 10);

		const avisos = programarRecordatorios([...atrasados, futuro], solo('entregas'), ahora);

		expect(avisos).toEqual([
			{
				id: 1,
				clave: 'entrega:futuro:manana',
				fecha: ms(2026, 3, 12, 9),
				tipo: 'entrega',
				pedidoId: 'futuro',
				nombreCliente: 'Alba',
				horaEntrega: '',
				momento: 'manana'
			},
			{
				id: 2,
				clave: 'entrega:futuro:hoy',
				fecha: ms(2026, 3, 13, 9),
				tipo: 'entrega',
				pedidoId: 'futuro',
				nombreCliente: 'Alba',
				horaEntrega: '',
				momento: 'hoy'
			}
		]);
	});

	it('como mucho diez pedidos pendientes, por fecha y por identificador', () => {
		const pedidos = Array.from({ length: 11 }, (_, indice) =>
			pedido({
				id: `p${String(indice).padStart(2, '0')}`,
				fechaEntrega: `2026-03-${String(11 + indice).padStart(2, '0')}`
			})
		).reverse();
		const avisos = programarRecordatorios(pedidos, solo('entregas'), ms(2026, 3, 10, 8));

		expect(avisos).toHaveLength(20);
		expect(avisos.map((aviso) => aviso.id)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
		expect(avisos[0].clave).toBe('entrega:p00:manana');
		expect(avisos[19].clave).toBe('entrega:p09:hoy');
		expect(avisos.some((aviso) => aviso.clave.startsWith('entrega:p10:'))).toBe(false);
	});

	it('programa cuatro lunes con la cantidad y el saldo por cobrar', () => {
		const pedidos = [entregado(1000), entregado(2500, 'c2')];
		const avisos = programarRecordatorios(pedidos, solo('cobros'), ms(2026, 3, 10, 8));

		expect(avisos.map((aviso) => aviso.clave)).toEqual([
			'cobro:2026-03-16',
			'cobro:2026-03-23',
			'cobro:2026-03-30',
			'cobro:2026-04-06'
		]);
		expect(avisos.map((aviso) => aviso.fecha)).toEqual([
			ms(2026, 3, 16, 10),
			ms(2026, 3, 23, 10),
			ms(2026, 3, 30, 10),
			ms(2026, 4, 6, 10)
		]);
		for (const aviso of avisos) {
			expect(aviso).toMatchObject({ tipo: 'cobro', cantidad: 2, totalCentavos: 3500 });
		}
	});

	it('no programa cobros si no hay saldo pendiente', () => {
		const pedidos = [entregado(0), pedido({ saldoCentavos: 500 })];
		expect(programarRecordatorios(pedidos, solo('cobros'), ms(2026, 3, 10, 8))).toEqual([]);
	});

	it('cuenta hoy si es lunes y todavía no son las 10', () => {
		const pedidos = [entregado(1000)];
		const temprano = programarRecordatorios(pedidos, solo('cobros'), ms(2026, 3, 9, 9));
		const tarde = programarRecordatorios(pedidos, solo('cobros'), ms(2026, 3, 9, 10));
		expect(temprano[0]).toMatchObject({
			clave: 'cobro:2026-03-09',
			fecha: ms(2026, 3, 9, 10)
		});
		expect(tarde[0].clave).toBe('cobro:2026-03-16');
	});

	it('programa tres días 1 de mes, con hoy si todavía no son las 10', () => {
		const temprano = programarRecordatorios([], solo('respaldo'), ms(2026, 4, 1, 9));
		const tarde = programarRecordatorios([], solo('respaldo'), ms(2026, 4, 1, 10));
		expect(temprano.map((aviso) => aviso.clave)).toEqual([
			'respaldo:2026-04-01',
			'respaldo:2026-05-01',
			'respaldo:2026-06-01'
		]);
		expect(temprano.map((aviso) => aviso.fecha)).toEqual([
			ms(2026, 4, 1, 10),
			ms(2026, 5, 1, 10),
			ms(2026, 6, 1, 10)
		]);
		expect(tarde.map((aviso) => aviso.clave)).toEqual([
			'respaldo:2026-05-01',
			'respaldo:2026-06-01',
			'respaldo:2026-07-01'
		]);
	});

	it('un interruptor apagado no produce avisos de su tipo', () => {
		const ahora = ms(2026, 3, 10, 8);
		const pedidos = [pedido(), entregado(1000)];
		expect(programarRecordatorios(pedidos, apagados, ahora)).toEqual([]);
		expect(
			programarRecordatorios(pedidos, solo('entregas'), ahora).every(
				(aviso) => aviso.tipo === 'entrega'
			)
		).toBe(true);
		expect(
			programarRecordatorios(pedidos, solo('cobros'), ahora).every(
				(aviso) => aviso.tipo === 'cobro'
			)
		).toBe(true);
		expect(
			programarRecordatorios(pedidos, solo('respaldo'), ahora).every(
				(aviso) => aviso.tipo === 'respaldo'
			)
		).toBe(true);
	});

	it('ordena por fecha y clave y da identificadores únicos', () => {
		const ahora = ms(2026, 3, 10, 8);
		const avisos = programarRecordatorios(
			[pedido(), entregado(1000)],
			{ entregas: true, cobros: true, respaldo: true },
			ahora
		);
		const claves = avisos.map((aviso) => aviso.clave);
		const fechas = avisos.map((aviso) => aviso.fecha);

		expect(avisos.map((aviso) => aviso.id)).toEqual(
			Array.from({ length: avisos.length }, (_, indice) => indice + 1)
		);
		expect(new Set(claves).size).toBe(claves.length);
		expect(fechas).toEqual([...fechas].sort((a, b) => a - b));
		expect(claves).toEqual([
			'entrega:p1:manana',
			'entrega:p1:hoy',
			'cobro:2026-03-16',
			'cobro:2026-03-23',
			'cobro:2026-03-30',
			'respaldo:2026-04-01',
			'cobro:2026-04-06',
			'respaldo:2026-05-01',
			'respaldo:2026-06-01'
		]);
	});

	it('con hora 08:00 adapta el aviso de hoy a cada hora de entrega', () => {
		const ahora = ms(2026, 3, 10, 7);
		const ajustes: RecordatoriosAjustes = { ...solo('entregas'), horaEntregas: '08:00' };
		const casos: [string, number][] = [
			['', ms(2026, 3, 11, 8)],
			['09:00', ms(2026, 3, 11, 8)],
			['08:30', ms(2026, 3, 11, 7, 30)],
			['00:30', ms(2026, 3, 11, 0)]
		];
		for (const [horaEntrega, esperado] of casos) {
			const avisos = programarRecordatorios([pedido({ horaEntrega })], ajustes, ahora);
			expect(avisos.find((aviso) => aviso.clave === 'entrega:p1:hoy')?.fecha, horaEntrega).toBe(
				esperado
			);
			expect(avisos.find((aviso) => aviso.clave === 'entrega:p1:manana')?.fecha, horaEntrega).toBe(
				ms(2026, 3, 10, 8)
			);
		}
	});

	it('con hora 20:00 y entrega a las 15:00 avisa a las 14:00', () => {
		const avisos = programarRecordatorios(
			[pedido({ horaEntrega: '15:00' })],
			{ ...solo('entregas'), horaEntregas: '20:00' },
			ms(2026, 3, 10, 8)
		);
		expect(avisos.find((aviso) => aviso.clave === 'entrega:p1:hoy')?.fecha).toBe(
			ms(2026, 3, 11, 14)
		);
	});

	it('con antes o mismo programa solo el aviso elegido', () => {
		const ahora = ms(2026, 3, 10, 8);
		const antes = programarRecordatorios(
			[pedido()],
			{ ...solo('entregas'), diasEntregas: 'antes' },
			ahora
		);
		const mismo = programarRecordatorios(
			[pedido()],
			{ ...solo('entregas'), diasEntregas: 'mismo' },
			ahora
		);
		expect(antes.map((aviso) => aviso.clave)).toEqual(['entrega:p1:manana']);
		expect(antes[0].fecha).toBe(ms(2026, 3, 10, 9));
		expect(mismo.map((aviso) => aviso.clave)).toEqual(['entrega:p1:hoy']);
		expect(mismo[0].fecha).toBe(ms(2026, 3, 11, 9));
	});

	it('programa cobros el día y la hora elegidos, y pasa a la semana siguiente si ya sonó', () => {
		const pedidos = [entregado(1000)];
		const ajustes: RecordatoriosAjustes = { ...solo('cobros'), diaCobros: 5, horaCobros: '18:00' };
		const antes = programarRecordatorios(pedidos, ajustes, ms(2026, 3, 12, 17));
		const despues = programarRecordatorios(pedidos, ajustes, ms(2026, 3, 13, 18, 1));
		expect(antes[0]).toMatchObject({ clave: 'cobro:2026-03-13', fecha: ms(2026, 3, 13, 18) });
		expect(despues[0]).toMatchObject({ clave: 'cobro:2026-03-20', fecha: ms(2026, 3, 20, 18) });
	});

	it('programa el respaldo a la hora elegida', () => {
		const avisos = programarRecordatorios(
			[],
			{ ...solo('respaldo'), horaRespaldo: '15:30' },
			ms(2026, 4, 1, 9)
		);
		expect(avisos[0]).toMatchObject({
			clave: 'respaldo:2026-04-01',
			fecha: ms(2026, 4, 1, 15, 30)
		});
	});
});

describe('completarRecordatorios', () => {
	it('da los valores de fábrica a un respaldo viejo y conserva los elegidos', () => {
		const viejo: RecordatoriosAjustes = { entregas: true, cobros: false, respaldo: true };
		expect(completarRecordatorios(viejo)).toEqual({
			...viejo,
			horaEntregas: '09:00',
			diasEntregas: 'ambos',
			horaCobros: '10:00',
			diaCobros: 1,
			horaRespaldo: '10:00',
			sonido: 'agudos'
		});
		const elegidos: Required<RecordatoriosAjustes> = {
			entregas: true,
			cobros: true,
			respaldo: true,
			horaEntregas: '08:00',
			diasEntregas: 'antes',
			horaCobros: '18:00',
			diaCobros: 5,
			horaRespaldo: '15:30',
			sonido: 'cerca'
		};
		expect(completarRecordatorios(elegidos)).toEqual(elegidos);
		expect(programarRecordatorios([pedido(), entregado(1000)], viejo, ms(2026, 3, 10, 8))).toEqual(
			programarRecordatorios(
				[pedido(), entregado(1000)],
				completarRecordatorios(viejo),
				ms(2026, 3, 10, 8)
			)
		);
	});
});
