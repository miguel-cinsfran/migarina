import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import { VERSION } from '$lib/version';
import { actualizador, type Actualizador } from './actualizador';
import { avisarVersion } from './aviso';
import { traerPublicada, type Publicada, type Resultado } from './publicada';
import { esMasNueva } from './version';

const CLAVE_ULTIMA = 'actualizaciones-ultima';
const CLAVE_NUEVA = 'actualizaciones-nueva';
const CLAVE_AVISADA = 'actualizaciones-avisada';
const UN_DIA_MS = 24 * 60 * 60 * 1000;

export type Fase = 'quieta' | 'buscando' | 'descargando' | 'instalando';
export type Fallo =
	null | 'busqueda' | 'descarga' | 'huella' | 'espacio' | 'instalacion' | 'cancelada';

export interface Partes {
	plugin: Actualizador;
	traer: typeof traerPublicada;
	avisarVersion: typeof avisarVersion;
	instalada: string;
	ahora: () => number;
	nativo: () => boolean;
}

const FALLOS_DESCARGA: Record<string, Exclude<Fallo, null>> = {
	RED: 'descarga',
	OCUPADO: 'descarga',
	ORIGEN: 'descarga',
	HUELLA: 'huella',
	ESPACIO: 'espacio',
	CANCELADA: 'cancelada'
};

function esPublicada(datos: unknown): datos is Publicada {
	if (typeof datos !== 'object' || datos === null) return false;
	const objeto = datos as Record<string, unknown>;
	return (
		typeof objeto.version === 'string' &&
		Array.isArray(objeto.novedades) &&
		objeto.novedades.every((linea) => typeof linea === 'string') &&
		typeof objeto.url === 'string' &&
		typeof objeto.sha256 === 'string' &&
		typeof objeto.tamano === 'number' &&
		Number.isFinite(objeto.tamano)
	);
}

function codigoDe(error: unknown): string {
	if (typeof error === 'object' && error !== null && 'code' in error) {
		const codigo = (error as { code: unknown }).code;
		return typeof codigo === 'string' ? codigo : '';
	}
	return '';
}

type Accion = 'buscar' | 'refrescar' | 'descargar' | 'cancelar' | 'instalar' | 'pedirPermiso';

export function crearActualizaciones(partes: Partial<Partes> = {}) {
	const opciones: Partes = {
		plugin: actualizador,
		traer: traerPublicada,
		avisarVersion,
		instalada: VERSION,
		ahora: () => Date.now(),
		nativo: () => Capacitor.isNativePlatform(),
		...partes
	};

	const datos = $state({
		fase: 'quieta' as Fase,
		nueva: null as Publicada | null,
		lista: false,
		porcentaje: 0,
		puedeInstalar: false,
		ultimaBusqueda: null as number | null,
		fallo: null as Fallo
	});

	const guardadaUltima = leerTexto(CLAVE_ULTIMA);
	if (guardadaUltima !== null && guardadaUltima.trim() !== '') {
		const numero = Number(guardadaUltima);
		if (Number.isFinite(numero)) datos.ultimaBusqueda = numero;
	}
	const guardadaNueva = leerTexto(CLAVE_NUEVA);
	if (guardadaNueva !== null && guardadaNueva !== '') {
		let cruda: unknown;
		try {
			cruda = JSON.parse(guardadaNueva);
		} catch {
			cruda = null;
		}
		if (esPublicada(cruda) && esMasNueva(cruda.version, opciones.instalada)) datos.nueva = cruda;
		else guardarTexto(CLAVE_NUEVA, '');
	}
	let avisada = leerTexto(CLAVE_AVISADA);
	let puedeSola = false;
	let redMedida = false;

	const enCurso: Partial<Record<Accion, Promise<unknown>>> = {};
	function unaSola<T>(accion: Accion, hacer: () => Promise<T>): Promise<T> {
		const actual = enCurso[accion] as Promise<T> | undefined;
		if (actual !== undefined) return actual;
		const promesa = hacer().finally(() => {
			delete enCurso[accion];
		});
		enCurso[accion] = promesa;
		return promesa;
	}

	function limpiarNueva(): void {
		datos.nueva = null;
		datos.lista = false;
		datos.porcentaje = 0;
		guardarTexto(CLAVE_NUEVA, '');
	}

	async function avisarSiCorresponde(momento: 'disponible' | 'lista'): Promise<void> {
		const nueva = datos.nueva;
		if (nueva === null || avisada === nueva.version) return;
		try {
			if (await opciones.avisarVersion(nueva.version, momento)) {
				avisada = nueva.version;
				guardarTexto(CLAVE_AVISADA, avisada);
			}
		} catch {
			// Un aviso que falla no impide seguir usando la aplicación.
		}
	}

	function buscar(): Promise<'nueva' | 'alDia' | 'fallo'> {
		return unaSola('buscar', async () => {
			datos.fase = 'buscando';
			datos.fallo = null;
			try {
				const resultado: Resultado = await opciones.traer();
				if (resultado.tipo === 'fallo') {
					datos.fallo = 'busqueda';
					return 'fallo';
				}
				datos.ultimaBusqueda = opciones.ahora();
				guardarTexto(CLAVE_ULTIMA, String(datos.ultimaBusqueda));
				if (resultado.tipo === 'ninguna') {
					limpiarNueva();
					return 'alDia';
				}
				if (!esMasNueva(resultado.publicada.version, opciones.instalada)) {
					limpiarNueva();
					return 'alDia';
				}
				const mismaHuella =
					datos.nueva !== null && resultado.publicada.sha256 === datos.nueva.sha256;
				datos.nueva = resultado.publicada;
				if (!mismaHuella) {
					datos.lista = false;
					datos.porcentaje = 0;
				}
				guardarTexto(CLAVE_NUEVA, JSON.stringify(resultado.publicada));
				return 'nueva';
			} catch {
				datos.fallo = 'busqueda';
				return 'fallo';
			} finally {
				datos.fase = 'quieta';
			}
		});
	}

	function refrescar(): Promise<void> {
		return unaSola('refrescar', async () => {
			try {
				const estado = await opciones.plugin.estado();
				datos.puedeInstalar = estado.puedeInstalar;
				datos.lista = datos.nueva !== null && estado.descargada === datos.nueva.sha256;
				puedeSola = estado.puedeSola;
				redMedida = estado.redMedida;
			} catch {
				// Un fallo al leer el estado no cambia lo que ya se sabía.
			}
		});
	}

	function descargar(): Promise<boolean> {
		return unaSola('descargar', async () => {
			const nueva = datos.nueva;
			if (nueva === null) return false;
			datos.fase = 'descargando';
			datos.fallo = null;
			datos.porcentaje = 0;
			datos.lista = false;
			try {
				await opciones.plugin.descargar({ url: nueva.url, sha256: nueva.sha256 });
				datos.porcentaje = 100;
				datos.lista = true;
				return true;
			} catch (error) {
				datos.fallo = FALLOS_DESCARGA[codigoDe(error)] ?? 'descarga';
				return false;
			} finally {
				datos.fase = 'quieta';
			}
		});
	}

	function cancelar(): Promise<void> {
		return unaSola('cancelar', async () => {
			try {
				await opciones.plugin.cancelar();
			} catch {
				// El corte ya se pidió o no había descarga en curso.
			}
		});
	}

	function instalar(sola = false): Promise<'entregada' | 'sinPermiso' | 'fallo'> {
		return unaSola('instalar', async () => {
			await refrescar();
			if (!datos.puedeInstalar) return 'sinPermiso';
			datos.fase = 'instalando';
			datos.fallo = null;
			try {
				await opciones.plugin.instalar({
					sola,
					canal: M.actualizaciones.canal,
					titulo: M.actualizaciones.avisoHechaTitulo,
					texto: M.actualizaciones.avisoHecha(datos.nueva?.version ?? '')
				});
				return 'entregada';
			} catch {
				datos.fase = 'quieta';
				datos.fallo = 'instalacion';
				return 'fallo';
			}
		});
	}

	function pedirPermiso(): Promise<void> {
		return unaSola('pedirPermiso', async () => {
			try {
				const resultado = await opciones.plugin.abrirPermiso();
				datos.puedeInstalar = resultado.puedeInstalar;
			} catch {
				// La persona cerró la pantalla sin cambiar el permiso.
			}
		});
	}

	async function alMostrarse(): Promise<void> {
		if (!opciones.nativo() || datos.fase !== 'quieta') return;
		const falloPrevio = datos.fallo;
		try {
			await refrescar();
			const modo = AJUSTES.actualizaciones.modo.leer();
			if (modo === 'nunca') return;
			const ahora = opciones.ahora();
			if (
				datos.ultimaBusqueda === null ||
				ahora - datos.ultimaBusqueda >= UN_DIA_MS ||
				datos.ultimaBusqueda > ahora
			) {
				const resultado = await buscar();
				if (resultado === 'fallo') datos.fallo = falloPrevio;
			}
			if (modo === 'instalar' && datos.nueva !== null && !datos.lista) {
				if (!redMedida || !AJUSTES.actualizaciones.soloWifi.leer()) {
					const bajo = await descargar();
					if (!bajo) datos.fallo = falloPrevio;
				}
			}
			if (modo === 'avisar') await avisarSiCorresponde('disponible');
			else if (modo === 'instalar' && datos.lista && (!datos.puedeInstalar || !puedeSola)) {
				await avisarSiCorresponde('lista');
			}
		} catch {
			datos.fallo = falloPrevio;
		}
	}

	async function alOcultarse(libre: boolean): Promise<void> {
		if (AJUSTES.actualizaciones.modo.leer() !== 'instalar' || !libre || datos.fase !== 'quieta')
			return;
		await refrescar();
		if (!datos.lista || !datos.puedeInstalar || !puedeSola) return;
		await instalar(true);
	}

	function escuchar(): () => void {
		let vivo = true;
		let manejadores: PluginListenerHandle[] = [];
		const registrar = (suscribir: () => Promise<PluginListenerHandle>) => {
			try {
				void Promise.resolve(suscribir())
					.then((manejador) => {
						if (vivo) manejadores.push(manejador);
						else void manejador.remove().catch(() => undefined);
					})
					.catch(() => undefined);
			} catch {
				// El plugin no aceptó la suscripción a eventos.
			}
		};
		registrar(() =>
			opciones.plugin.addListener('progreso', ({ porcentaje }) => {
				if (vivo && typeof porcentaje === 'number') datos.porcentaje = porcentaje;
			})
		);
		registrar(() =>
			opciones.plugin.addListener('instalacion', ({ estado: situacion }) => {
				if (!vivo) return;
				if (situacion === 'cancelada') {
					datos.fase = 'quieta';
					datos.fallo = 'cancelada';
				} else if (situacion === 'fallo') {
					datos.fase = 'quieta';
					datos.fallo = 'instalacion';
				} else if (situacion === 'porConfirmar') {
					datos.fase = 'quieta';
					datos.fallo = null;
					void avisarSiCorresponde('lista');
				}
			})
		);
		return () => {
			vivo = false;
			for (const manejador of manejadores) void manejador.remove().catch(() => undefined);
			manejadores = [];
		};
	}

	return {
		get fase() {
			return datos.fase;
		},
		get nueva() {
			return datos.nueva;
		},
		get lista() {
			return datos.lista;
		},
		get porcentaje() {
			return datos.porcentaje;
		},
		get puedeInstalar() {
			return datos.puedeInstalar;
		},
		get ultimaBusqueda() {
			return datos.ultimaBusqueda;
		},
		get fallo() {
			return datos.fallo;
		},
		buscar,
		refrescar,
		descargar,
		cancelar,
		instalar,
		pedirPermiso,
		alMostrarse,
		alOcultarse,
		escuchar
	};
}

export const actualizaciones = crearActualizaciones();
