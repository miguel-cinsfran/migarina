export type DiasDeEntregas = 'antes' | 'mismo' | 'ambos';
export type SonidoDeAviso = 'agudos' | 'largo' | 'cerca' | 'telefono';

export type RecordatoriosAjustes = {
	entregas: boolean;
	cobros: boolean;
	respaldo: boolean;
	horaEntregas?: string;
	diasEntregas?: DiasDeEntregas;
	horaCobros?: string;
	diaCobros?: number;
	horaRespaldo?: string;
	sonido?: SonidoDeAviso;
};

export function completarRecordatorios(
	ajustes: RecordatoriosAjustes
): Required<RecordatoriosAjustes> {
	return {
		entregas: ajustes.entregas,
		cobros: ajustes.cobros,
		respaldo: ajustes.respaldo,
		horaEntregas: ajustes.horaEntregas ?? '09:00',
		diasEntregas: ajustes.diasEntregas ?? 'ambos',
		horaCobros: ajustes.horaCobros ?? '10:00',
		diaCobros: ajustes.diaCobros ?? 1,
		horaRespaldo: ajustes.horaRespaldo ?? '10:00',
		sonido: ajustes.sonido ?? 'agudos'
	};
}

export interface PedidoParaRecordatorio {
	id: string;
	nombreCliente: string | null;
	fechaEntrega: string;
	horaEntrega: string;
	estado: 'pendiente' | 'entregado';
	saldoCentavos: number;
}

type AvisoSinId =
	| {
			clave: string;
			fecha: number;
			tipo: 'entrega';
			pedidoId: string;
			nombreCliente: string | null;
			horaEntrega: string;
			momento: 'manana' | 'hoy';
	  }
	| {
			clave: string;
			fecha: number;
			tipo: 'cobro';
			cantidad: number;
			totalCentavos: number;
	  }
	| {
			clave: string;
			fecha: number;
			tipo: 'respaldo';
	  };

export type AvisoProgramado = AvisoSinId & { id: number };

const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

function comparar(a: string, b: string): number {
	if (a === b) return 0;
	return a < b ? -1 : 1;
}

// El constructor con componentes separados respeta la hora local del
// teléfono, incluso en el cambio de horario.
function diaDeEntrega(fecha: string, desplazamiento: number, hora: string): number {
	const [anio, mes, dia] = fecha.split('-').map(Number);
	const [horas, minutos] = hora.split(':').map(Number);
	return new Date(anio, mes - 1, dia + desplazamiento, horas, minutos, 0, 0).getTime();
}

function horaDelAvisoDeHoy(horaEntrega: string, horaElegida: string): string {
	if (!FORMATO_HORA.test(horaEntrega)) return horaElegida;
	const [horasEntrega, minutosEntrega] = horaEntrega.split(':').map(Number);
	const [horasElegidas, minutosElegidos] = horaElegida.split(':').map(Number);
	const entrega = horasEntrega * 60 + minutosEntrega;
	if (entrega >= horasElegidas * 60 + minutosElegidos + 60) return horaElegida;
	const adelantada = Math.max(0, entrega - 60);
	return `${String(Math.floor(adelantada / 60)).padStart(2, '0')}:${String(adelantada % 60).padStart(2, '0')}`;
}

function compararHora(a: string, b: string): number {
	if (a === b) return 0;
	if (a === '') return 1;
	if (b === '') return -1;
	return comparar(a, b);
}

function claveDe(fecha: number): string {
	const local = new Date(fecha);
	const mes = String(local.getMonth() + 1).padStart(2, '0');
	const dia = String(local.getDate()).padStart(2, '0');
	return `${local.getFullYear()}-${mes}-${dia}`;
}

function proximo(ahora: number, diaSemana: number, hora: string): number {
	const [horas, minutos] = hora.split(':').map(Number);
	const fecha = new Date(ahora);
	fecha.setHours(horas, minutos, 0, 0);
	fecha.setDate(fecha.getDate() + ((diaSemana - fecha.getDay() + 7) % 7));
	if (fecha.getTime() <= ahora) fecha.setDate(fecha.getDate() + 7);
	return fecha.getTime();
}

function semanaDespues(fecha: number): number {
	const siguiente = new Date(fecha);
	siguiente.setDate(siguiente.getDate() + 7);
	return siguiente.getTime();
}

function primerDiaDelMes(ahora: number, hora: string): number {
	const [horas, minutos] = hora.split(':').map(Number);
	const fecha = new Date(ahora);
	fecha.setDate(1);
	fecha.setHours(horas, minutos, 0, 0);
	if (fecha.getTime() <= ahora) fecha.setMonth(fecha.getMonth() + 1);
	fecha.setDate(1);
	return fecha.getTime();
}

function mesDespues(fecha: number): number {
	const siguiente = new Date(fecha);
	siguiente.setMonth(siguiente.getMonth() + 1);
	siguiente.setDate(1);
	return siguiente.getTime();
}

export function programarRecordatorios(
	pedidos: PedidoParaRecordatorio[],
	ajustes: RecordatoriosAjustes,
	ahora: number
): AvisoProgramado[] {
	const completo = completarRecordatorios(ajustes);
	const avisos: AvisoSinId[] = [];

	if (completo.entregas) {
		const pendientes = pedidos
			.filter((pedido) => pedido.estado === 'pendiente' && FORMATO_FECHA.test(pedido.fechaEntrega))
			.sort(
				(a, b) =>
					comparar(a.fechaEntrega, b.fechaEntrega) ||
					compararHora(a.horaEntrega, b.horaEntrega) ||
					comparar(a.id, b.id)
			)
			.map((pedido) => {
				const propios: AvisoSinId[] = [];
				const manana = diaDeEntrega(pedido.fechaEntrega, -1, completo.horaEntregas);
				const hoy = diaDeEntrega(
					pedido.fechaEntrega,
					0,
					horaDelAvisoDeHoy(pedido.horaEntrega, completo.horaEntregas)
				);
				if (
					(completo.diasEntregas === 'antes' || completo.diasEntregas === 'ambos') &&
					manana > ahora
				) {
					propios.push({
						clave: `entrega:${pedido.id}:manana`,
						fecha: manana,
						tipo: 'entrega',
						pedidoId: pedido.id,
						nombreCliente: pedido.nombreCliente,
						horaEntrega: pedido.horaEntrega,
						momento: 'manana'
					});
				}
				if (
					(completo.diasEntregas === 'mismo' || completo.diasEntregas === 'ambos') &&
					hoy > ahora
				) {
					propios.push({
						clave: `entrega:${pedido.id}:hoy`,
						fecha: hoy,
						tipo: 'entrega',
						pedidoId: pedido.id,
						nombreCliente: pedido.nombreCliente,
						horaEntrega: pedido.horaEntrega,
						momento: 'hoy'
					});
				}
				return propios;
			})
			.filter((propios) => propios.length > 0)
			.slice(0, 10);
		for (const propios of pendientes) avisos.push(...propios);
	}

	if (completo.cobros) {
		const porCobrar = pedidos.filter(
			(pedido) => pedido.estado === 'entregado' && pedido.saldoCentavos > 0
		);
		if (porCobrar.length > 0) {
			const cantidad = porCobrar.length;
			const totalCentavos = porCobrar.reduce((suma, pedido) => suma + pedido.saldoCentavos, 0);
			let dia = proximo(ahora, completo.diaCobros, completo.horaCobros);
			for (let indice = 0; indice < 4; indice++) {
				avisos.push({
					clave: `cobro:${claveDe(dia)}`,
					fecha: dia,
					tipo: 'cobro',
					cantidad,
					totalCentavos
				});
				dia = semanaDespues(dia);
			}
		}
	}

	if (completo.respaldo) {
		let diaUno = primerDiaDelMes(ahora, completo.horaRespaldo);
		for (let indice = 0; indice < 3; indice++) {
			avisos.push({ clave: `respaldo:${claveDe(diaUno)}`, fecha: diaUno, tipo: 'respaldo' });
			diaUno = mesDespues(diaUno);
		}
	}

	avisos.sort((a, b) => a.fecha - b.fecha || comparar(a.clave, b.clave));
	return avisos.map((aviso, indice) => ({ ...aviso, id: indice + 1 }));
}
