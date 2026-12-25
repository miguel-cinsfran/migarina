function separarNumero(
	texto: string,
	puntosDeMiles = false
): { entero: string; fraccion: string } | null {
	const limpio = texto.trim();
	const milesConComa = /^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d+)?$/.test(limpio);
	if (milesConComa) {
		const [entero, fraccion = ''] = limpio.split('.');
		return { entero: entero.replaceAll(',', ''), fraccion };
	}
	if (puntosDeMiles && /^[1-9]\d{0,2}(?:\.\d{3})+$/.test(limpio)) {
		return { entero: limpio.replaceAll('.', ''), fraccion: '' };
	}
	const partes = limpio.split(/[,.]/);
	if (!/^\d+(?:[,.]\d+)?$/.test(limpio) || partes.length > 2) return null;
	return { entero: partes[0], fraccion: partes[1] ?? '' };
}

export function interpretarMonto(texto: string, decimales: number): number | null {
	if (!Number.isInteger(decimales) || decimales < 0) return null;
	const numero = separarNumero(texto, decimales === 0);
	if (!numero || numero.fraccion.length > decimales) return null;

	const fraccion = numero.fraccion.padEnd(decimales, '0');
	const resultado = Number(`${numero.entero}${fraccion}`);
	return Number.isSafeInteger(resultado) ? resultado : null;
}

export function interpretarCantidad(texto: string): number | null {
	const numero = separarNumero(texto);
	if (!numero) return null;
	const resultado = Number(`${numero.entero}.${numero.fraccion || '0'}`);
	return Number.isFinite(resultado) && resultado > 0 ? resultado : null;
}

export function interpretarEntero(texto: string): number | null {
	const numero = separarNumero(texto);
	if (!numero || numero.fraccion) return null;
	const resultado = Number(numero.entero);
	return Number.isSafeInteger(resultado) && resultado > 0 ? resultado : null;
}

// Vender al costo es legítimo, así que el recargo acepta el cero.
// Reusa la misma lectura de número que las cantidades.
export function interpretarPorcentaje(texto: string): number | null {
	const numero = separarNumero(texto);
	if (!numero) return null;
	const resultado = Number(`${numero.entero}.${numero.fraccion || '0'}`);
	return Number.isFinite(resultado) && resultado >= 0 ? resultado : null;
}
