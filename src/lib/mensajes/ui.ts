// Todos los textos que lee u oye la persona viven acá: las pantallas y
// los componentes los toman de M en vez de escribirlos a mano.
// Un texto que lleva datos es una función que devuelve la frase entera.
// El plural sale siempre de plural para que el 1 no suene en plural.
import { TEXTOS_DE_ACTUALIZACIONES } from './actualizaciones';
import { TEXTOS_DE_AJUSTES } from './ajustes';
import { TEXTOS_DE_BARRA } from './barra';
import { TEXTOS_DE_BORRADORES } from './borradores';
import { TEXTOS_DE_BUSQUEDA } from './busqueda';
import { TEXTOS_DE_CLIENTES } from './clientes';
import { TEXTOS_DE_COCINA } from './cocina';
import { TEXTOS_DE_COMUN } from './comun';
import { TEXTOS_DE_COMPRAS } from './compras';
import { TEXTOS_DE_DECORACIONES } from './decoraciones';
import { TEXTOS_DE_DIBUJOS } from './dibujos';
import { TEXTOS_DE_FICHA_DE_PEDIDO } from './ficha-de-pedido';
import { TEXTOS_DE_FILAS_DE_PEDIDOS } from './filas-de-pedidos';
import { TEXTOS_DE_INICIO } from './inicio';
import { TEXTOS_DE_INGREDIENTES } from './ingredientes';
import { TEXTOS_DE_LISTA_DE_PRECIOS } from './lista-de-precios';
import { TEXTOS_DE_MASCOTA } from './mascota';
import { TEXTOS_DE_MEDIDAS } from './medidas';
import { TEXTOS_DE_MERCADO } from './mercado';
import { TEXTOS_DE_MERCANCIAS } from './mercancias';
import { TEXTOS_DE_MIGA } from './miga';
import { TEXTOS_DE_PEDIDOS } from './pedidos';
import { TEXTOS_DE_PRESENTACIONES } from './presentaciones';
import { TEXTOS_DE_PREPARAR } from './preparar';
import { TEXTOS_DE_RECETAS } from './recetas';
import { TEXTOS_DE_RECETAS_DENTRO } from './recetas-dentro';
import { TEXTOS_DE_RECORDATORIOS } from './recordatorios';
import { TEXTOS_DE_RENGLONES } from './renglones';
import { TEXTOS_DE_RESPALDO } from './respaldo';
import { TEXTOS_DE_SOLO_DENTRO } from './solo-dentro';
import { TEXTOS_DE_VENTAS } from './ventas';

export { plural } from './plural';
export { textoDeGanancia } from './comun';
export type { DatosDePresupuesto, LineaDePresupuesto } from './presupuesto';

export const M = {
	comun: TEXTOS_DE_COMUN,
	inicio: TEXTOS_DE_INICIO,
	compras: TEXTOS_DE_COMPRAS,
	busqueda: TEXTOS_DE_BUSQUEDA,
	barra: TEXTOS_DE_BARRA,
	ingredientes: TEXTOS_DE_INGREDIENTES,
	recetas: TEXTOS_DE_RECETAS,
	recetasDentro: TEXTOS_DE_RECETAS_DENTRO,
	soloDentro: TEXTOS_DE_SOLO_DENTRO,
	cocina: TEXTOS_DE_COCINA,
	decoraciones: TEXTOS_DE_DECORACIONES,
	dibujos: TEXTOS_DE_DIBUJOS,
	mercancias: TEXTOS_DE_MERCANCIAS,
	pedidos: TEXTOS_DE_PEDIDOS,
	fichaDePedido: TEXTOS_DE_FICHA_DE_PEDIDO,
	filasDePedidos: TEXTOS_DE_FILAS_DE_PEDIDOS,
	presentaciones: TEXTOS_DE_PRESENTACIONES,
	preparar: TEXTOS_DE_PREPARAR,
	mascota: TEXTOS_DE_MASCOTA,
	miga: TEXTOS_DE_MIGA,
	clientes: TEXTOS_DE_CLIENTES,
	ajustes: TEXTOS_DE_AJUSTES,
	recordatorios: TEXTOS_DE_RECORDATORIOS,
	respaldo: TEXTOS_DE_RESPALDO,
	medidas: TEXTOS_DE_MEDIDAS,
	mercado: TEXTOS_DE_MERCADO,
	listaDePrecios: TEXTOS_DE_LISTA_DE_PRECIOS,
	actualizaciones: TEXTOS_DE_ACTUALIZACIONES,
	ventas: TEXTOS_DE_VENTAS,
	borradores: TEXTOS_DE_BORRADORES,
	renglones: TEXTOS_DE_RENGLONES
};
