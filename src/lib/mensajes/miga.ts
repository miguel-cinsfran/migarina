import { formatear } from '$lib/dominio/dinero';
import type {
	AccesorioMiga,
	ConteosMiga,
	GestoMiga,
	ProximaEntrega,
	SeccionMiga,
	SituacionMercancias,
	SituacionRecetas
} from '$lib/dominio/miga';
import type { EstadoMascota } from '$lib/dominio/mascota';
import type { Moneda } from '$lib/dominio/tipos';
import { TEXTOS_DE_MASCOTA } from './mascota';
import { plural } from './plural';

function cuandoDeEntrega(dias: number): string {
	return dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : `en ${dias} días`;
}

function cuandoDePrecio(dias: number): string {
	return dias === 0 ? 'hoy' : dias === 1 ? 'ayer' : `hace ${dias} días`;
}

export const TEXTOS_DE_MIGA = {
	presentacion:
		'Miga es una gatita naranja claro, de panza blanca y ojos azules. Lleva un collar azul con cascabel dorado.',
	globo: ['Miau.', 'Miaaau.', 'Mrrp.', 'Prrr.'],
	accesorio: {
		canasta: [
			'Miga empuja la canasta con la patita.',
			'Miga revisa la canasta.',
			'Miga quiere ver qué hay en la canasta.'
		],
		harina: [
			'Miga toca la bolsa de harina.',
			'Miga deja una huella en la harina.',
			'Miga olfatea la bolsa de harina.'
		],
		cuchara: [
			'Miga mueve la cuchara de madera.',
			'Miga juega con la cuchara de madera.',
			'Miga quiere revolver la masa.'
		],
		caja: [
			'Miga empuja la caja con la patita.',
			'Miga juega con la caja de cartón.',
			'Miga quiere meterse en la caja.'
		],
		ovillo: [
			'Miga juega con el ovillo.',
			'Miga empuja el ovillo.',
			'Miga quiere desenredar el ovillo.'
		]
	} satisfies Record<AccesorioMiga, readonly string[]>,
	gestos: {
		estirarse: [
			'Miga se estira.',
			'Miga se estira hasta la punta de la cola.',
			'Miga arquea el lomo y se estira.'
		],
		lamerse: ['Miga se lame una patita.', 'Miga se lava la cara con la patita.'],
		cabezada: ['Miga cabecea contenta.', 'Miga dice que sí con la cabeza.'],
		mirarCola: ['Miga se mira la cola.', 'Miga descubre que tiene cola.'],
		olfatear: [
			'Miga olfatea el aire.',
			'Miga huele algo rico.',
			'Miga mueve los bigotes y olfatea.'
		],
		amasar: ['Miga amasa con las patitas.', 'Miga amasa como si hiciera galletas.'],
		parpadearDespacio: ['Miga te mira y parpadea despacio.', 'Miga cierra los ojitos despacio.'],
		saltar: ['Miga da un saltito.', 'Miga salta de alegría.'],
		revolcarse: [
			'Miga tiene cosquillas y se revuelca.',
			'Miga se pone panza arriba.',
			'Miga ronronea y se revuelca.'
		],
		despertar: ['Miga se despierta.', 'Miga abre un ojo y después el otro.', 'Miga se despereza.'],
		maullar: ['Miga maúlla bajito.', 'Miga maúlla y te mira.'],
		moverOrejas: ['Miga mueve las orejas.', 'Miga oye algo y mueve una oreja.'],
		ladearCabeza: ['Miga ladea la cabeza.', 'Miga te mira con la cabeza ladeada.'],
		saludar: ['Miga saluda con la patita.', 'Miga levanta una patita y saluda.'],
		sacudirse: ['Miga se sacude de la nariz a la cola.', 'Miga se sacude y suena su cascabel.'],
		mirarArriba: ['Miga mira hacia arriba.', 'Miga sigue algo con la mirada.'],
		agacharse: ['Miga se agacha y se asoma.', 'Miga juega a esconderse.'],
		ronronear: ['Miga ronronea.', 'Miga ronronea con los ojos cerrados.'],
		estornudar: ['Miga estornuda.', 'Miga tiene harina en la nariz y estornuda.'],
		rascarse: ['Miga se rasca detrás de la oreja.', 'Miga se rasca y entrecierra los ojos.'],
		relamerse: ['Miga se relame.', 'Miga se pasa la lengua por los bigotes.'],
		guino: ['Miga guiña un ojo.', 'Miga te hace un guiño.'],
		mimar: ['Miga te mira con cariño.', 'Miga te quiere mucho.'],
		frotarse: ['Miga se frota contra la pantalla.', 'Miga se acerca y pide mimos.'],
		bostezar: ['Miga bosteza.', 'Miga bosteza con la boca muy abierta.'],
		perseguirCola: ['Miga persigue su cola.', 'Miga da vueltas detrás de su cola.'],
		cazarMariposa: ['Miga intenta atrapar una mariposa.', 'Miga ve una mariposa y la sigue.'],
		hacerseBolita: ['Miga se hace una bolita.', 'Miga se enrosca con la cola.'],
		comerGalleta: ['Miga come una galleta.', 'Miga muerde una galleta y deja migas.'],
		bailar: ['Miga baila.', 'Miga se mece de un lado al otro.'],
		dormitar: ['Miga duerme y mueve una patita.', 'Miga sueña con galletas.', 'Miga ronca bajito.'],
		adormecerse: ['Miga se va quedando dormida.', 'Miga tiene sueño y cierra los ojitos.'],
		acostarse: ['Miga se acuesta.', 'Miga se acurruca para dormir.'],
		dormirse: ['Miga se duerme.', 'Miga se quedó dormida.']
	} satisfies Record<Exclude<GestoMiga, 'accesorio' | 'bienvenida'>, readonly string[]>,
	secciones: {
		inicio: [
			{ gesto: 'mirarArriba', texto: 'Miga te estaba esperando.' },
			{ gesto: 'frotarse', texto: 'Miga se acomoda en la cocina.' },
			{ gesto: 'ladearCabeza', texto: 'Miga quiere saber qué toca hoy.' },
			{ gesto: 'ronronear', texto: 'Miga está contenta de verte.' }
		],
		pedidos: [
			{ gesto: 'mirarArriba', texto: 'Miga espera el próximo pedido.' },
			{ gesto: 'parpadearDespacio', texto: 'Miga cuida los pedidos.' },
			{ gesto: 'saltar', texto: 'Miga quiere ir a la entrega.' },
			{ gesto: 'olfatear', texto: 'Miga adivina por el olor qué pedido es.' }
		],
		ingredientes: [
			{ gesto: 'olfatear', texto: 'Miga reconoce el olor del azúcar.' },
			{ gesto: 'ladearCabeza', texto: 'Miga busca la vainilla.' },
			{ gesto: 'moverOrejas', texto: 'Miga cuida la alacena.' },
			{ gesto: 'estornudar', texto: 'Miga tiene harina en los bigotes.' }
		],
		recetas: [
			{ gesto: 'amasar', texto: 'Miga espera junto al horno.' },
			{ gesto: 'relamerse', texto: 'Miga quiere probar la masa.' },
			{ gesto: 'olfatear', texto: 'Miga huele las galletas recién hechas.' },
			{ gesto: 'ladearCabeza', texto: 'Miga inventa una receta de atún.' }
		],
		mercancias: [
			{ gesto: 'frotarse', texto: 'Miga quiere quedarse con todas las cajas.' },
			{ gesto: 'amasar', texto: 'Miga acomoda la mercancía.' },
			{ gesto: 'mirarArriba', texto: 'Miga vigila la mercancía.' },
			{ gesto: 'saltar', texto: 'Miga encontró su caja favorita.' }
		],
		compras: [
			{ gesto: 'olfatear', texto: 'Miga revisa las bolsas del mercado.' },
			{ gesto: 'agacharse', texto: 'Miga se mete en una bolsa.' },
			{ gesto: 'ladearCabeza', texto: 'Miga cuida el monedero.' },
			{ gesto: 'relamerse', texto: 'Miga busca si trajiste atún.' }
		],
		ajustes: [
			{ gesto: 'agacharse', texto: 'Miga quiere tocar todos los botones.' },
			{ gesto: 'ladearCabeza', texto: 'Miga mira cómo cambia todo.' },
			{ gesto: 'bostezar', texto: 'Miga descansa mientras eliges.' },
			{ gesto: 'maullar', texto: 'Miga prueba su maullido.' }
		]
	} satisfies Record<SeccionMiga, readonly { gesto: GestoMiga; texto: string }[]>,
	boton: (texto: string) => `Miga: ${texto}`,
	descripcion:
		'Es una gatita naranja claro, de panza blanca y ojos azules. Lleva un collar azul con cascabel dorado.',
	dormida: 'Está dormida.',
	inicio: (estado: EstadoMascota, moneda: Moneda) => TEXTOS_DE_MASCOTA.aviso(estado, moneda),
	pedidos: (s: ProximaEntrega) =>
		s.nombre === null
			? `La próxima entrega es un pedido sin cliente, ${cuandoDeEntrega(s.dias)}.`
			: `La próxima entrega es el pedido de ${s.nombre}, ${cuandoDeEntrega(s.dias)}.`,
	compras: (s: { nombre: string; dias: number }) =>
		`El último precio anotado es el de ${s.nombre}, de ${cuandoDePrecio(s.dias)}.`,
	ingredientes: (s: { cantidad: number; masViejo: { nombre: string; dias: number } }) =>
		s.masViejo.dias === 0
			? 'Todos los precios se anotaron hoy.'
			: `El precio más viejo es el de ${s.masViejo.nombre}, de hace ${plural(s.masViejo.dias, 'día', 'días')}.`,
	recetas: (s: SituacionRecetas) =>
		s.sinIngredientes > 0
			? `Hay ${plural(s.sinIngredientes, 'receta', 'recetas')} sin ingredientes.`
			: s.cantidad === 1
				? 'La receta tiene ingredientes.'
				: `Las ${plural(s.cantidad, 'receta tiene', 'recetas tienen')} ingredientes.`,
	mercancias: (s: SituacionMercancias, moneda: Moneda) =>
		s.masGanancia === null
			? `Hay ${plural(s.cantidad, 'mercancía', 'mercancías')} sin ganancia calculada.`
			: `Más ganancia por unidad: ${s.masGanancia.nombre}, ${formatear(s.masGanancia.gananciaCentavos, moneda)}.`,
	ajustes: (s: ConteosMiga) =>
		`Guardados: ${plural(s.ingredientes, 'ingrediente', 'ingredientes')}, ` +
		`${plural(s.recetas, 'receta', 'recetas')}, ` +
		`${plural(s.mercancias, 'mercancía', 'mercancías')} y ` +
		`${plural(s.pedidos, 'pedido', 'pedidos')}.`
} as const;
