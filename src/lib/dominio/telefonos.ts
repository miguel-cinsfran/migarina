export type CodigoPais = 'MX' | 'PY';

export const PAISES = {
	MX: { codigo: 'MX', nombre: 'México', prefijo: '52', moneda: 'MXN', digitos: 10 },
	PY: { codigo: 'PY', nombre: 'Paraguay', prefijo: '595', moneda: 'PYG', digitos: 9 }
} as const satisfies Record<
	CodigoPais,
	{ codigo: CodigoPais; nombre: string; prefijo: string; moneda: string; digitos: number }
>;

export function paisDeMoneda(codigo: string): CodigoPais {
	return Object.values(PAISES).find((pais) => pais.moneda === codigo)?.codigo ?? 'MX';
}

export function numeroInternacional(telefono: string, pais: CodigoPais): string | null {
	const limpio = telefono.replace(/[\s\-().]/g, '');
	if (limpio.startsWith('+') || limpio.startsWith('00')) {
		const digitos = limpio.replace(/^(\+|00)/, '');
		return /^\d{8,15}$/.test(digitos) ? digitos : null;
	}
	if (!/^\d+$/.test(limpio)) return null;
	const { prefijo, digitos } = PAISES[pais];
	if (limpio.startsWith(prefijo) && limpio.length === digitos + prefijo.length) return limpio;
	const sinCero = limpio.startsWith('0') ? limpio.slice(1) : limpio;
	return sinCero.length === digitos ? `${prefijo}${sinCero}` : null;
}

export function enlaceDeLlamada(telefono: string, pais: CodigoPais): string | null {
	const escritos = telefono.replace(/\D/g, '');
	if (escritos.length < 3) return null;
	const internacional = numeroInternacional(telefono, pais);
	return internacional ? `tel:+${internacional}` : `tel:${escritos}`;
}

export function enlaceDeWhatsApp(
	telefono: string,
	pais: CodigoPais,
	texto?: string
): string | null {
	const internacional = numeroInternacional(telefono, pais);
	if (!internacional) return null;
	const base = `https://wa.me/${internacional}`;
	return texto ? `${base}?text=${encodeURIComponent(texto)}` : base;
}
