// La WebView se achica al abrir el teclado, así que una altura actual
// menor que el 75 por ciento de la máxima vista delata al teclado abierto.
export function tecladoAbierto(alturaActual: number, alturaMaxima: number): boolean {
	if (alturaMaxima <= 0) return false;
	return alturaActual < alturaMaxima * 0.75;
}
