import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { guardarTexto, leerTexto } from '$lib/preferencias/guardadas';
import type { BaseDeDatos } from './db';
import { db as basePredeterminada } from './db';
import { añoMesDía, armarExportacion, escribirArchivo, hayDatos } from './respaldo';

const CLAVE_ULTIMA = 'copia-automatica-ultima';
const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;
const ESPERA_MS = 5000;
const MAXIMO_COPIAS = 4;
const PATRON_AUTOMATICA = /^migarina-automatica-\d{4}-\d{2}-\d{2}\.json$/;

let enCurso: Promise<void> | null = null;

function nombreDeCopiaAutomatica(ahora: number): string {
	return `migarina-automatica-${añoMesDía(new Date(ahora))}.json`;
}

export function leerUltimaCopia(ahora = Date.now()): number | null {
	const texto = leerTexto(CLAVE_ULTIMA);
	if (texto === null || texto.trim() === '') return null;
	const momento = Number(texto);
	if (!Number.isFinite(momento) || momento > ahora) return null;
	return momento;
}

async function recortar(nombreRecien: string): Promise<void> {
	let nombres: string[];
	try {
		const { files } = await Filesystem.readdir({ path: '', directory: Directory.Documents });
		nombres = files.map((archivo) => archivo.name);
	} catch {
		return;
	}
	const otras = nombres
		.filter((nombre) => nombre !== nombreRecien && PATRON_AUTOMATICA.test(nombre))
		.sort();
	const sobran = Math.max(0, otras.length - (MAXIMO_COPIAS - 1));
	for (const nombre of otras.slice(0, sobran)) {
		try {
			await Filesystem.deleteFile({ path: nombre, directory: Directory.Documents });
		} catch {
			// Una copia que no se pudo borrar no impide borrar las demás.
		}
	}
}

async function ejecutar(base: BaseDeDatos, ahora: number): Promise<void> {
	if (!Capacitor.isNativePlatform()) return;
	if (!AJUSTES.respaldo.automatica.leer()) return;
	const ultima = leerUltimaCopia(ahora);
	if (ultima !== null && ahora - ultima < SEMANA_MS) return;
	const nombre = nombreDeCopiaAutomatica(ahora);
	try {
		if (!(await hayDatos(base))) return;
		const permiso = await Filesystem.checkPermissions();
		if (permiso.publicStorage !== 'granted') return;
		await escribirArchivo(await armarExportacion(base, ahora), nombre, false);
	} catch {
		return;
	}
	guardarTexto(CLAVE_ULTIMA, String(ahora));
	await recortar(nombre);
}

export function intentarCopiaAutomatica(
	base: BaseDeDatos = basePredeterminada,
	ahora = Date.now()
): Promise<void> {
	if (enCurso) return enCurso;
	enCurso = ejecutar(base, ahora).finally(() => {
		enCurso = null;
	});
	return enCurso;
}

export function vigilarCopias(): () => void {
	if (!Capacitor.isNativePlatform()) return () => undefined;
	let activo = true;
	let temporizador: ReturnType<typeof setTimeout> | undefined;

	const cancelar = () => {
		if (temporizador === undefined) return;
		clearTimeout(temporizador);
		temporizador = undefined;
	};

	const programar = () => {
		cancelar();
		temporizador = setTimeout(() => {
			temporizador = undefined;
			if (activo) void intentarCopiaAutomatica();
		}, ESPERA_MS);
	};

	const alCambiarVisibilidad = () => {
		if (document.visibilityState === 'visible') programar();
		else cancelar();
	};

	if (document.visibilityState !== 'hidden') programar();
	document.addEventListener('visibilitychange', alCambiarVisibilidad);

	return () => {
		activo = false;
		cancelar();
		document.removeEventListener('visibilitychange', alCambiarVisibilidad);
	};
}
