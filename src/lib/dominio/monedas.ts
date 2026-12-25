import type { Moneda } from './tipos';

export const MONEDAS = {
	MXN: { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 },
	PYG: { codigo: 'PYG', decimales: 0, multiploRedondeoCentavos: 500 }
} as const satisfies Record<string, Moneda>;

export function nombreDeMoneda(codigo: string): string {
	if (codigo === 'MXN') return 'Peso mexicano';
	if (codigo === 'PYG') return 'Guaraní';
	return codigo;
}

export function nombreEnPluralDeMoneda(codigo: string): string {
	if (codigo === 'MXN') return 'pesos mexicanos';
	if (codigo === 'PYG') return 'guaraníes';
	return codigo;
}
