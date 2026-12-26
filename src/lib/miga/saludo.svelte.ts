let desde = $state<number | null>(null);

export function saludar(): void {
	desde = Date.now();
}

export function saludoDesde(): number | null {
	return desde;
}
