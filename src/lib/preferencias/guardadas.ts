export function leerTexto(clave: string): string | null {
	try {
		return localStorage.getItem(clave);
	} catch {
		return null;
	}
}

export function guardarTexto(clave: string, valor: string): void {
	try {
		localStorage.setItem(clave, valor);
	} catch {
		return;
	}
}

export function leerInterruptor(clave: string, fabrica: boolean): boolean {
	try {
		const guardado = localStorage.getItem(clave);
		if (guardado === '1') return true;
		if (guardado === '0') return false;
		return fabrica;
	} catch {
		return fabrica;
	}
}

export function guardarInterruptor(clave: string, valor: boolean): void {
	try {
		localStorage.setItem(clave, valor ? '1' : '0');
	} catch {
		return;
	}
}

export function leerNivel(clave: string, fabrica: number): number {
	try {
		const guardado = localStorage.getItem(clave);
		if (guardado === null || guardado.trim() === '') return fabrica;
		const numero = Number(guardado);
		if (!Number.isFinite(numero)) return fabrica;
		return Math.min(1, Math.max(0, numero));
	} catch {
		return fabrica;
	}
}

export function guardarNivel(clave: string, valor: number): void {
	try {
		localStorage.setItem(clave, String(Math.min(1, Math.max(0, valor))));
	} catch {
		return;
	}
}
