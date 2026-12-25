import type { Medidas } from '$lib/dominio/tipos';
import { plural } from './plural';

export const TEXTOS_DE_MEDIDAS = {
	titulo: 'Medidas',
	valorUso: (uso: Medidas['uso']) =>
		uso === 'gramos' ? 'Gramos' : uso === 'tazas' ? 'Tazas' : 'Gramos y tazas',
	leyendaUso: 'Cómo escribir las cantidades',
	opcionGramos: 'Gramos y mililitros',
	opcionTazas: 'Tazas y cucharadas',
	opcionAmbas: 'Las dos',
	etiquetaTazaMl: 'Una taza, en mililitros',
	etiquetaCucharadaMl: 'Una cucharada, en mililitros',
	etiquetaCucharaditaMl: 'Una cucharadita, en mililitros',
	botonFabrica: 'Usar las medidas de fábrica',
	avisoGuardado: (cambios: number) =>
		cambios === 0
			? 'Cambios guardados.'
			: `Cambios guardados. Cambia el costo de ${plural(cambios, 'receta', 'recetas')}.`,
	filaTazaTitulo: 'Una taza pesa',
	valorTaza: (gramos: number) => `${gramos} gramos`,
	sinPeso: 'Sin anotar',
	tituloTazaDe: (nombre: string) => `Una taza de ${nombre}`,
	etiquetaPesoDeTaza: 'Peso de una taza, en gramos',
	ayudaPesoPropuesto: 'Valor propuesto. Cámbialo si tu taza pesa otra cosa.'
};
