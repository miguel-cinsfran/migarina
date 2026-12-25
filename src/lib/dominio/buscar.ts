function normalizar(texto: string): string {
	return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

export function coincide(nombre: string, consulta: string): boolean {
	const buscada = normalizar(consulta);
	if (buscada === '') return true;
	return normalizar(nombre).includes(buscada);
}

export function mismoNombre(a: string, b: string): boolean {
	return normalizar(a).replace(/\s+/g, ' ') === normalizar(b).replace(/\s+/g, ' ');
}
