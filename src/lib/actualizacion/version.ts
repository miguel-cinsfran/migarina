function partes(texto: string): [number, number, number] | null {
	const coincidencia = /^(\d+)\.(\d+)\.(\d+)$/.exec(texto);
	if (!coincidencia) return null;
	return [Number(coincidencia[1]), Number(coincidencia[2]), Number(coincidencia[3])];
}

export function esMasNueva(candidata: string, instalada: string): boolean {
	const nuevas = partes(candidata);
	const viejas = partes(instalada);
	if (nuevas === null || viejas === null) return false;
	for (let i = 0; i < 3; i += 1) {
		if (nuevas[i] !== viejas[i]) return nuevas[i] > viejas[i];
	}
	return false;
}
