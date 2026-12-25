/**
 * Las dos regiones viven en el layout desde el primer momento. Vaciar antes
 * de escribir fuerza al lector a anunciar aunque el mensaje se repita; lo que
 * queda escrito se borra para no estorbar al explorar por tacto.
 */

type Temporizadores = {
	escritura?: ReturnType<typeof setTimeout>;
	limpieza?: ReturnType<typeof setTimeout>;
	detenerEspera?: () => void;
};

const pendientes = new Map<string, Temporizadores>();

function preparar(id: string): { region: HTMLElement; temporizadores: Temporizadores } | null {
	const region = document.getElementById(id);
	if (!region) return null;
	const temporizadores = pendientes.get(id) ?? {};
	if (temporizadores.escritura !== undefined) clearTimeout(temporizadores.escritura);
	if (temporizadores.limpieza !== undefined) clearTimeout(temporizadores.limpieza);
	temporizadores.detenerEspera?.();
	pendientes.delete(id);
	return { region, temporizadores };
}

function escribir(
	id: string,
	region: HTMLElement,
	mensaje: string,
	temporizadores: Temporizadores
): void {
	region.textContent = mensaje;
	temporizadores.limpieza = setTimeout(() => {
		region.textContent = '';
		pendientes.delete(id);
	}, 10000);
	pendientes.set(id, temporizadores);
}

function anunciar(id: string, mensaje: string): void {
	if (mensaje === '') return;
	const preparado = preparar(id);
	if (!preparado) return;
	const { region, temporizadores } = preparado;

	region.textContent = '';
	temporizadores.escritura = setTimeout(() => {
		escribir(id, region, mensaje, temporizadores);
	}, 50);
	pendientes.set(id, temporizadores);
}

export function anunciarPolite(mensaje: string): void {
	anunciar('live-polite', mensaje);
}

export function anunciarAssertive(mensaje: string): void {
	anunciar('live-assertive', mensaje);
}

export function hayAvisoEnEspera(): boolean {
	return [...pendientes.values()].some((t) => t.detenerEspera !== undefined);
}

export function anunciarConFocoQuieto(mensaje: string): void {
	if (mensaje === '') return;
	const id = 'live-polite';
	const preparado = preparar(id);
	if (!preparado) return;
	const { region, temporizadores } = preparado;

	region.textContent = '';
	let quieto: ReturnType<typeof setTimeout> | undefined;

	const detenerEspera = () => {
		if (quieto !== undefined) clearTimeout(quieto);
		clearTimeout(tope);
		document.removeEventListener('focusin', alMoverFoco);
		delete temporizadores.detenerEspera;
	};

	const abandonar = () => {
		detenerEspera();
		if (pendientes.get(id) === temporizadores) pendientes.delete(id);
	};

	const publicar = () => {
		const vigente = document.getElementById(id);
		if (vigente !== region) {
			abandonar();
			return;
		}
		detenerEspera();
		escribir(id, vigente, mensaje, temporizadores);
	};

	const alMoverFoco = () => {
		if (document.getElementById(id) !== region) {
			abandonar();
			return;
		}
		if (quieto !== undefined) clearTimeout(quieto);
		quieto = setTimeout(publicar, 1000);
	};

	// El lector descarta lo que se escribe mientras lee el foco nuevo; se espera
	// a que el foco quede quieto un segundo, con un tope de cuatro desde el pedido.
	temporizadores.detenerEspera = detenerEspera;
	pendientes.set(id, temporizadores);
	document.addEventListener('focusin', alMoverFoco);
	const tope = setTimeout(publicar, 4000);
	quieto = setTimeout(publicar, 1000);
}
