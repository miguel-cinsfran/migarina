/**
 * Al cambiar de seccion, el foco tiene que quedar en el encabezado de la
 * seccion nueva. Si no, el lector sigue leyendo desde donde estaba, o desde
 * el principio del documento, y la persona no sabe que cambio de pantalla.
 *
 * La funcion pone el `tabindex` si falta, asi que funciona aunque una pagina
 * nueva se olvide de ponerlo.
 */

let pendiente: HTMLElement | null = null;
let supresion = false;
let rutaDeLlegada: string | null = null;
let focoEnFila = false;

function sinConsulta(ruta: string): string {
	return ruta.split('?')[0];
}

export function prepararLlegada(ruta: string | null): void {
	rutaDeLlegada = ruta === null ? null : sinConsulta(ruta);
	focoEnFila = false;
}

export function hayLlegadaPendiente(): boolean {
	return rutaDeLlegada !== null;
}

export function rutaDeLlegadaPendiente(): string | null {
	return rutaDeLlegada;
}

export function llegoALaFila(): boolean {
	return focoEnFila;
}

export function enfocarEncabezado(documento: Document = document): boolean {
	const encabezado = documento.querySelector('h1');
	if (!encabezado) return false;

	if (!encabezado.hasAttribute('tabindex')) {
		encabezado.setAttribute('tabindex', '-1');
	}
	encabezado.focus();
	pendiente = encabezado;
	supresion = true;
	return documento.activeElement === encabezado;
}

export function enfocarLlegada(documento: Document = document): boolean {
	if (focoEnFila && pendiente?.isConnected && documento.activeElement === pendiente) return true;
	if (rutaDeLlegada !== null) {
		const candidatos = documento.querySelectorAll<HTMLElement>('main a[href], main [data-abre]');
		for (const candidato of candidatos) {
			const ruta = candidato.getAttribute('data-abre') ?? candidato.getAttribute('href');
			if (ruta !== null && sinConsulta(ruta) === rutaDeLlegada) {
				rutaDeLlegada = null;
				focoEnFila = true;
				supresion = false;
				candidato.focus();
				pendiente = candidato;
				return documento.activeElement === candidato;
			}
		}
	}
	return enfocarEncabezado(documento);
}

export function reaplicarFocoPendiente(): boolean {
	const objetivo = pendiente;
	pendiente = null;
	if (!objetivo) return true;
	const activo = document.activeElement;
	if (activo !== null && activo !== document.body) return true;
	if (!objetivo.isConnected) return false;
	objetivo.focus();
	return document.activeElement === objetivo;
}

export function consumirSupresionAnuncioDeRuta(): boolean {
	const valor = supresion;
	supresion = false;
	return valor;
}

export function resetearSupresionAnuncioDeRuta(): void {
	supresion = false;
}
