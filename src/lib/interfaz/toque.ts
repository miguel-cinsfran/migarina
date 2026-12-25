const PLAZO_TOCADO_MS = 320;
const temporizadores = new WeakMap<Element, ReturnType<typeof setTimeout>>();

export function tocar(elemento: Element): void {
	const anterior = temporizadores.get(elemento);
	if (anterior !== undefined) clearTimeout(anterior);
	elemento.removeAttribute('data-tocado');
	// Forzar el reflujo reinicia el gesto si se toca otra vez antes de los 320 ms.
	void (elemento as HTMLElement).offsetWidth;
	elemento.setAttribute('data-tocado', '');
	const temporizador = setTimeout(() => {
		elemento.removeAttribute('data-tocado');
		temporizadores.delete(elemento);
	}, PLAZO_TOCADO_MS);
	temporizadores.set(elemento, temporizador);
}

export function iniciarToques(raiz: ParentNode): () => void {
	const alTocar = (evento: Event) => {
		const destino = evento.target;
		if (!(destino instanceof Element)) return;
		const control = destino.closest('button, a, summary');
		if (control) tocar(control);
	};
	raiz.addEventListener('click', alTocar, true);
	return () => raiz.removeEventListener('click', alTocar, true);
}
