import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { Ajustes, BaseDeDatos } from './db';
import { db as basePredeterminada } from './db';
import { EsquemaExportacion, VERSION_EXPORTE, type Exportacion } from './esquema';

const almacenes = [
	'ingredientes',
	'cambiosDePrecio',
	'recetas',
	'lineasDeReceta',
	'mercancias',
	'compras',
	'gastosDeCompra',
	'gastosDeReceta',
	'ajustes',
	'clientes',
	'pedidos',
	'lineasDePedido',
	'decoraciones',
	'decoracionesDeReceta'
] as const;

export async function armarExportacion(
	base: BaseDeDatos = basePredeterminada,
	fechaExportacion = Date.now()
): Promise<Exportacion> {
	const datos = await Promise.all(almacenes.map((almacen) => base[almacen].toArray()));
	return EsquemaExportacion.parse({
		version: VERSION_EXPORTE,
		fechaExportacion,
		...Object.fromEntries(almacenes.map((almacen, indice) => [almacen, datos[indice]]))
	});
}

export function añoMesDía(fecha: Date): string {
	const año = fecha.getFullYear();
	const mes = String(fecha.getMonth() + 1).padStart(2, '0');
	const día = String(fecha.getDate()).padStart(2, '0');
	return `${año}-${mes}-${día}`;
}

export function nombreDeArchivo(ahora: number): string {
	return `migarina-${añoMesDía(new Date(ahora))}.json`;
}

function nombreDeCopiaPrevia(ahora: number): string {
	const fecha = new Date(ahora);
	const horas = String(fecha.getHours()).padStart(2, '0');
	const minutos = String(fecha.getMinutes()).padStart(2, '0');
	const segundos = String(fecha.getSeconds()).padStart(2, '0');
	return `migarina-antes-de-importar-${añoMesDía(fecha)}-${horas}${minutos}${segundos}.json`;
}

export function leerArchivo(
	texto: string
): { archivo: Exportacion } | { motivo: 'formato' | 'version' } {
	let crudo: unknown;
	try {
		crudo = JSON.parse(texto);
	} catch {
		return { motivo: 'formato' };
	}
	const version =
		typeof crudo === 'object' && crudo !== null && 'version' in crudo
			? (crudo as { version: unknown }).version
			: undefined;
	if (typeof version === 'number' && version > VERSION_EXPORTE) {
		return { motivo: 'version' };
	}
	const resultado = EsquemaExportacion.safeParse(crudo);
	return resultado.success ? { archivo: resultado.data } : { motivo: 'formato' };
}

export async function aplicarImportacion(
	base: BaseDeDatos = basePredeterminada,
	crudo: unknown
): Promise<void> {
	const resultado = leerArchivo(JSON.stringify(crudo) ?? '');
	if ('motivo' in resultado) {
		throw new Error(
			resultado.motivo === 'version'
				? 'El archivo viene de una versión más nueva de la aplicación.'
				: 'El archivo de respaldo no tiene un formato válido.'
		);
	}
	const archivo = resultado.archivo;

	await base.transaction(
		'rw',
		[
			base.ingredientes,
			base.cambiosDePrecio,
			base.recetas,
			base.lineasDeReceta,
			base.mercancias,
			base.compras,
			base.gastosDeCompra,
			base.gastosDeReceta,
			base.ajustes,
			base.clientes,
			base.pedidos,
			base.lineasDePedido,
			base.decoraciones,
			base.decoracionesDeReceta
		],
		async () => {
			await Promise.all([
				base.ingredientes.clear(),
				base.cambiosDePrecio.clear(),
				base.recetas.clear(),
				base.lineasDeReceta.clear(),
				base.mercancias.clear(),
				base.compras.clear(),
				base.gastosDeCompra.clear(),
				base.gastosDeReceta.clear(),
				base.ajustes.clear(),
				base.clientes.clear(),
				base.pedidos.clear(),
				base.lineasDePedido.clear(),
				base.decoraciones.clear(),
				base.decoracionesDeReceta.clear()
			]);
			await Promise.all([
				base.ingredientes.bulkAdd(archivo.ingredientes),
				base.cambiosDePrecio.bulkAdd(archivo.cambiosDePrecio),
				base.recetas.bulkAdd(archivo.recetas),
				base.lineasDeReceta.bulkAdd(archivo.lineasDeReceta),
				base.mercancias.bulkAdd(archivo.mercancias),
				base.compras.bulkAdd(archivo.compras),
				base.gastosDeCompra.bulkAdd(archivo.gastosDeCompra),
				base.gastosDeReceta.bulkAdd(archivo.gastosDeReceta),
				base.ajustes.bulkAdd(archivo.ajustes as Ajustes[]),
				base.clientes.bulkAdd(archivo.clientes),
				base.pedidos.bulkAdd(archivo.pedidos),
				base.lineasDePedido.bulkAdd(archivo.lineasDePedido),
				base.decoraciones.bulkAdd(archivo.decoraciones),
				base.decoracionesDeReceta.bulkAdd(archivo.decoracionesDeReceta)
			]);
		}
	);
}

export async function escribirArchivo(
	archivo: Exportacion,
	nombre: string,
	compartir: boolean
): Promise<'documentos' | 'descargas'> {
	const contenido = JSON.stringify(archivo, null, 2);
	if (Capacitor.isNativePlatform()) {
		// En el teléfono, Capacitor escribe el respaldo y ofrece compartirlo.
		const guardado = await Filesystem.writeFile({
			path: nombre,
			data: contenido,
			directory: Directory.Documents,
			encoding: Encoding.UTF8
		});
		if (compartir) {
			try {
				await Share.share({ title: nombre, url: guardado.uri });
			} catch {
				// El archivo ya está escrito; cerrar el menú de compartir no es un fallo.
			}
		}
		return 'documentos';
	}

	// En el navegador, el respaldo se descarga mediante un enlace temporal.
	const url = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }));
	const enlace = document.createElement('a');
	enlace.href = url;
	enlace.download = nombre;
	enlace.click();
	URL.revokeObjectURL(url);
	return 'descargas';
}

export function guardarArchivo(
	archivo: Exportacion,
	nombre: string
): Promise<'documentos' | 'descargas'> {
	return escribirArchivo(archivo, nombre, true);
}

export async function hayDatos(base: BaseDeDatos = basePredeterminada): Promise<boolean> {
	const [ingredientes, recetas, mercancias, pedidos] = await Promise.all([
		base.ingredientes.count(),
		base.recetas.count(),
		base.mercancias.count(),
		base.pedidos.count()
	]);
	return ingredientes + recetas + mercancias + pedidos > 0;
}

export async function guardarCopiaPrevia(
	base: BaseDeDatos = basePredeterminada,
	ahora = Date.now()
): Promise<string | null> {
	if (!(await hayDatos(base))) return null;
	const nombre = nombreDeCopiaPrevia(ahora);
	await escribirArchivo(await armarExportacion(base, ahora), nombre, false);
	return nombre;
}
