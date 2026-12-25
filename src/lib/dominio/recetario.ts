import type { FamiliaUnidad, Unidad } from './tipos';

const nombres: Record<Unidad, [string, string]> = {
	g: ['gramo', 'gramos'],
	kg: ['kilo', 'kilos'],
	ml: ['mililitro', 'mililitros'],
	l: ['litro', 'litros'],
	u: ['unidad', 'unidades'],
	docena: ['docena', 'docenas'],
	taza: ['taza', 'tazas'],
	cucharada: ['cucharada', 'cucharadas'],
	cucharadita: ['cucharadita', 'cucharaditas']
};

export function nombreDeUnidad(unidad: Unidad, cantidad: number): string {
	const [singular, plural] = nombres[unidad];
	return cantidad === 1 ? singular : plural;
}

function formatearCantidad(cantidad: number): string {
	return String(Math.round(cantidad * 100) / 100);
}

const unidadMayor: Partial<Record<Unidad, Unidad>> = { g: 'kg', ml: 'l' };
const unidadBase: Record<FamiliaUnidad, Unidad> = { peso: 'g', volumen: 'ml', conteo: 'u' };

function textoDeFraccion(cantidad: number, unidad: Unidad): string | null {
	const redondeada = Math.round(cantidad * 100) / 100;
	const enteros = Math.floor(redondeada);
	const fraccion = redondeada - enteros;
	let nombre: string;
	if (Math.abs(fraccion - 0.25) < 1e-9) nombre = 'un cuarto';
	else if (Math.abs(fraccion - 0.33) <= 0.01 + 1e-9) nombre = 'un tercio';
	else if (Math.abs(fraccion - 0.5) < 1e-9) nombre = 'media';
	else if (Math.abs(fraccion - 0.67) <= 0.01 + 1e-9) nombre = 'dos tercios';
	else if (Math.abs(fraccion - 0.75) < 1e-9) nombre = 'tres cuartos';
	else return null;
	if (enteros === 0) {
		const preposicion = nombre === 'media' ? '' : ' de';
		return `${nombre}${preposicion} ${nombreDeUnidad(unidad, 1)}`;
	}
	return `${formatearCantidad(enteros)} ${nombreDeUnidad(unidad, enteros)} y ${nombre}`;
}

// Desde mil gramos o mililitros se dice en kilos o litros, pero solo si
// queda exacto con dos decimales: 1234 gramos no se redondea a 1.23 kilos.
export function textoDeCantidad(cantidad: number, unidad: Unidad): string {
	if (unidad === 'taza' || unidad === 'cucharada' || unidad === 'cucharadita') {
		const fraccion = textoDeFraccion(cantidad, unidad);
		if (fraccion !== null) return fraccion;
		return `${formatearCantidad(cantidad)} ${nombreDeUnidad(unidad, cantidad)}`;
	}
	const mayor = unidadMayor[unidad];
	const centesimas = cantidad / 10;
	if (mayor && cantidad >= 1000 && Math.abs(centesimas - Math.round(centesimas)) < 1e-9) {
		const enMayor = Math.round(centesimas) / 100;
		return `${formatearCantidad(enMayor)} ${nombreDeUnidad(mayor, enMayor)}`;
	}
	return `${formatearCantidad(cantidad)} ${nombreDeUnidad(unidad, cantidad)}`;
}

export function textoDeCantidadDeFamilia(cantidad: number, familia: FamiliaUnidad): string {
	return textoDeCantidad(cantidad, unidadBase[familia]);
}

export function textoDeIngrediente(cantidad: number, unidad: Unidad, nombre: string): string {
	return `${textoDeCantidad(cantidad, unidad)} de ${nombre}`;
}

export function pasosDePreparacion(texto: string): string[] {
	return texto
		.split('\n')
		.map((renglon) => renglon.trim())
		.filter((renglon) => renglon.length > 0)
		.map((renglon) => renglon.replace(/^(?:[•\-*]\s*|\d+\s*[.)]\s*)/, '').trim())
		.filter((paso) => paso.length > 0);
}

const numero = '\\d+(?:[,.]\\d+)?';
const unidadDeTiempo = '(?:minutos?|min|horas?|h|segundos?|seg)';
const patronDuracion = new RegExp(
	`(?<horas>${numero})\\s*(?<uHoras>horas?|h)\\s*(?:y\\s*)?(?<minutos>${numero})\\s*(?<uMinutos>minutos?|min)\\b` +
		`|(?<primero>${numero})\\s*(?:a|-|–)\\s*${numero}\\s*(?<uRango>${unidadDeTiempo})\\b` +
		`|(?<cantidad>${numero})\\s*(?<uSimple>${unidadDeTiempo})\\b` +
		`|(?<literal>media\\s+hora|un\\s+minuto|una\\s+hora)\\b`,
	'gi'
);

const milisegundosPorUnidad: Record<string, number> = {
	minuto: 60000,
	minutos: 60000,
	min: 60000,
	hora: 3600000,
	horas: 3600000,
	h: 3600000,
	segundo: 1000,
	segundos: 1000,
	seg: 1000
};

const duracionesEscritas: Record<string, number> = {
	'media hora': 1800000,
	'un minuto': 60000,
	'una hora': 3600000
};

function numeroDe(texto: string): number {
	return Number(texto.replace(',', '.'));
}

function unidadConcordada(cantidad: number, unidad: string): string {
	const normalizada = unidad.toLowerCase();
	if (normalizada === 'min' || normalizada === 'h' || normalizada === 'seg') return normalizada;
	return cantidad === 1
		? normalizada.replace(/s$/, '')
		: normalizada.endsWith('s')
			? normalizada
			: `${normalizada}s`;
}

export function duracionesDelPaso(texto: string): { ms: number; texto: string }[] {
	const encontradas: { ms: number; texto: string }[] = [];
	const vistas = new Set<number>();
	for (const coincidencia of texto.matchAll(patronDuracion)) {
		const grupos = coincidencia.groups ?? {};
		const dicho = coincidencia[0].replace(/\s+/g, ' ');
		let ms: number;
		let duracion: string;
		if (grupos.horas !== undefined) {
			ms = Math.round(
				numeroDe(grupos.horas) * milisegundosPorUnidad[grupos.uHoras.toLowerCase()] +
					numeroDe(grupos.minutos) * milisegundosPorUnidad[grupos.uMinutos.toLowerCase()]
			);
			duracion = dicho;
		} else if (grupos.primero !== undefined) {
			const cantidad = numeroDe(grupos.primero);
			ms = Math.round(cantidad * milisegundosPorUnidad[grupos.uRango.toLowerCase()]);
			duracion = `${grupos.primero} ${unidadConcordada(cantidad, grupos.uRango)}`;
		} else if (grupos.literal !== undefined) {
			ms = duracionesEscritas[grupos.literal.toLowerCase().replace(/\s+/g, ' ')];
			duracion = dicho;
		} else {
			ms = Math.round(
				numeroDe(grupos.cantidad) * milisegundosPorUnidad[grupos.uSimple.toLowerCase()]
			);
			duracion = dicho;
		}
		if (vistas.has(ms)) continue;
		vistas.add(ms);
		encontradas.push({ ms, texto: duracion });
		if (encontradas.length === 3) break;
	}
	return encontradas;
}

export function textoDeRestante(ms: number): string {
	const segundos = Math.max(0, Math.ceil(ms / 1000));
	const horas = Math.floor(segundos / 3600);
	const minutos = Math.floor((segundos % 3600) / 60);
	const resto = segundos % 60;
	if (horas > 0) {
		return `${horas}:${String(minutos).padStart(2, '0')}:${String(resto).padStart(2, '0')}`;
	}
	return `${minutos}:${String(resto).padStart(2, '0')}`;
}
