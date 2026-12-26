import type { EventoDeInterfaz } from '../sonido/eventos';
import { TEXTOS_DE_RECORDATORIOS } from './recordatorios';

export const TEXTOS_DE_AJUSTES = {
	nombreDeFila: (titulo: string, valor?: string) => (valor ? `${titulo}: ${valor}` : titulo),
	grupoPrecios: 'Precios y pedidos',
	grupoAspecto: 'Aspecto y sonido',
	grupoDatos: 'Tus datos',
	grupoInformacion: 'Información',
	negocioTitulo: 'Tu negocio',
	negocioDescripcion: 'Sale en los presupuestos y en la lista de precios.',
	sinNegocio: 'Sin nombre',
	etiquetaNombreNegocio: 'Nombre del negocio, opcional',
	etiquetaComoPagar: 'Cómo te pagan, opcional',
	ayudaComoPagar: 'Por ejemplo, los datos de tu cuenta.',
	etiquetaPaisClientes: 'País de tus clientes',
	interruptorOtrosPaises: 'Clientes de otros países',
	detalleOtrosPaises: 'Deja elegir el país en cada cliente.',
	preciosTitulo: 'Moneda y precios',
	trabajoTitulo: 'Trabajo y gastos fijos',
	valorTrabajo: (hora: string) => `Una hora cuesta ${hora}`,
	sinTrabajo: 'Sin usar',
	trabajoDescripcion: 'Se suma al costo de las recetas que dicen cuántos minutos llevan.',
	etiquetaPorHora: 'Cuánto quieres ganar por hora',
	etiquetaGastosDelMes: 'Gastos fijos del mes',
	ayudaGastosDelMes: 'Luz, gas, internet, alquiler.',
	etiquetaHorasDelMes: 'Horas de trabajo al mes',
	errorHorasDelMes: 'Escribe cuántas horas trabajas al mes',
	horaCuesta: (importe: string) => `Una hora cuesta ${importe}.`,
	cambiosGuardadosConHora: (importe: string) => `Cambios guardados. Una hora cuesta ${importe}.`,
	respaldoTitulo: 'Respaldo',
	valorPrecios: (moneda: string, recargo: number) => `${moneda}, recargo de ${recargo} por ciento`,
	valorSonidos: (activos: boolean) => (activos ? 'Activados' : 'Desactivados'),
	recordatoriosTitulo: 'Recordatorios',
	valorRecordatorios: (entregas: boolean, cobros: boolean, respaldo: boolean) => {
		const activos: string[] = [];
		if (entregas) activos.push(TEXTOS_DE_RECORDATORIOS.tituloAvisoEntregas);
		if (cobros) activos.push(TEXTOS_DE_RECORDATORIOS.tituloAvisoCobros);
		if (respaldo) activos.push(TEXTOS_DE_RECORDATORIOS.tituloAvisoRespaldo);
		return activos.length === 0 ? 'Desactivados' : activos.join(', ');
	},
	cargando: 'Cargando configuración.',
	preferenciasTitulo: 'Preferencias de cálculo',
	etiquetaMoneda: 'Moneda',
	botonAplicarMoneda: 'Aplicar moneda',
	errorMonedaBloqueada:
		'La moneda no se puede cambiar mientras haya ingredientes o recetas. Los precios guardados no se convierten.',
	monedaCambiada: (moneda: string) => `Moneda cambiada a ${moneda}.`,
	etiquetaRecargo: 'Recargo general, en por ciento',
	ejemploRecargo: 'Con 50 por ciento, algo que cuesta 100 se vende a 150.',
	etiquetaRedondeo: (moneda: string) => `Redondeo del precio de venta, en ${moneda}`,
	ayudaRedondeo: 'El precio de venta se redondea siempre hacia arriba.',
	errorRedondeo: 'Escribe un redondeo válido',
	cambiosGuardados: 'Cambios guardados.',
	etiquetaSonidos: 'Sonidos de la app',
	sonidosTitulo: 'Sonidos',
	interruptor: {
		activado: 'Activado',
		desactivado: 'Desactivado'
	},
	volumen: {
		nombre: 'Volumen',
		valor: (n: number) => `${n} %`
	},
	temaDeSonidos: {
		leyenda: 'Tema de sonidos',
		reposteriaEtiqueta: 'Repostería',
		reposteriaDescripcion: 'Manteles, gotas, azúcar y leche.',
		papelEtiqueta: 'Papel y madera',
		papelDescripcion: 'Hojas, cartas y golpes suaves.',
		anunciado: (etiqueta: string) => `Tema de sonidos: ${etiqueta}.`
	},
	escucharSonidos: 'Escuchar cada sonido',
	nombresDeSonidos: [
		{ evento: 'abrir', nombre: 'Pantalla abierta' },
		{ evento: 'volver', nombre: 'Vuelta atrás' },
		{ evento: 'seccion', nombre: 'Cambio de sección' },
		{ evento: 'nuevo', nombre: 'Algo nuevo' },
		{ evento: 'guardado', nombre: 'Guardado' },
		{ evento: 'agregado', nombre: 'Agregado a una lista' },
		{ evento: 'quitado', nombre: 'Quitado de una lista' },
		{ evento: 'pregunta', nombre: 'Pregunta' },
		{ evento: 'cancelar', nombre: 'Cancelado' },
		{ evento: 'eliminado', nombre: 'Borrado' },
		{ evento: 'error', nombre: 'Error' },
		{ evento: 'ajuste', nombre: 'Ajuste cambiado' },
		{ evento: 'cobro', nombre: 'Cobro registrado' },
		{ evento: 'entregado', nombre: 'Pedido entregado' },
		{ evento: 'duplicado', nombre: 'Copia creada' },
		{ evento: 'compartido', nombre: 'Texto compartido' },
		{ evento: 'calculado', nombre: 'Cálculo hecho' },
		{ evento: 'marcado', nombre: 'Casilla marcada' },
		{ evento: 'desmarcado', nombre: 'Casilla desmarcada' },
		{ evento: 'paso', nombre: 'Cambio de paso' },
		{ evento: 'cuenta', nombre: 'Temporizador en marcha' },
		{ evento: 'temporizador', nombre: 'Fin del temporizador' },
		{ evento: 'terminado', nombre: 'Receta terminada' },
		{ evento: 'respaldo', nombre: 'Respaldo hecho' }
	] as const satisfies readonly { evento: EventoDeInterfaz; nombre: string }[],
	musica: {
		titulo: 'Música',
		interruptor: 'Música de fondo',
		volumen: 'Volumen de la música',
		valor: (activada: boolean, porcentaje: number) =>
			activada ? `Activada, ${porcentaje} %` : 'Desactivada'
	},
	miga: {
		titulo: 'Miga',
		mostrar: 'Mostrar a Miga',
		avisoSeMuestra: 'Miga se muestra en la app.',
		avisoNoSeMuestra: 'Miga ya no se muestra en la app.',
		noSeMuestra: 'No se muestra.',
		sonidos: 'Sonidos de Miga',
		volumen: 'Volumen de Miga',
		anunciarGestos: 'Anunciar sus gestos',
		movimiento: {
			leyenda: 'Movimiento de Miga',
			solaEtiqueta: 'Sola',
			solaDescripcion: 'Se mueve sin tocarla y también al tocarla.',
			toqueEtiqueta: 'Al tocarla',
			toqueDescripcion: 'Solo se mueve cuando la tocas.',
			quietaEtiqueta: 'Quieta',
			quietaDescripcion: 'No se mueve.'
		},
		movimientoElegido: (etiqueta: string) => `Movimiento de Miga: ${etiqueta}.`,
		valor: (sonidos: boolean, movimiento: 'sola' | 'toque' | 'quieta') =>
			`${sonidos ? 'Con sonidos.' : 'Sin sonidos.'} ${
				movimiento === 'sola'
					? 'Se mueve sola.'
					: movimiento === 'toque'
						? 'Se mueve al tocarla.'
						: 'Quieta.'
			}`
	},
	aspecto: {
		titulo: 'Aspecto',
		leyenda: 'Elige cómo se ve la app',
		sistemaEtiqueta: 'Según el teléfono',
		sistemaDescripcion: 'Claro u oscuro, igual que el resto del teléfono.',
		claroEtiqueta: 'Claro',
		claroDescripcion: 'Fondo claro y texto oscuro.',
		oscuroEtiqueta: 'Oscuro',
		oscuroDescripcion: 'Fondo oscuro y texto claro.',
		contrasteEtiqueta: 'Alto contraste',
		contrasteDescripcion: 'Negro, blanco y amarillo, con bordes marcados.',
		anunciado: (etiqueta: string) => `Aspecto: ${etiqueta}.`
	},
	movimiento: {
		leyenda: 'Animaciones',
		sistemaEtiqueta: 'Como el teléfono',
		sistemaDescripcion: 'Siguen el ajuste de animaciones del teléfono.',
		activadasEtiqueta: 'Activadas',
		activadasDescripcion: 'Todo se mueve, aunque el teléfono lo quite.',
		desactivadasEtiqueta: 'Desactivadas',
		desactivadasDescripcion: 'Nada se mueve.',
		anunciado: (etiqueta: string) => `Animaciones: ${etiqueta}.`
	},
	acerca: {
		titulo: 'Acerca de',
		version: (version: string) => `Versión ${version}`,
		hechaPor: 'Hecha por Miguel Ángel Insfrán Caballero.',
		datos: 'Tus datos se guardan solo en el teléfono.',
		creditos: 'Letra: Atkinson Hyperlegible Next. Sonidos: Freesound, de dominio público.'
	}
};
