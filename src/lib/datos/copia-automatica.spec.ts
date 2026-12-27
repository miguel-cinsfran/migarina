import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const dobles = vi.hoisted(() => ({
	esNativa: vi.fn(() => true),
	writeFile: vi.fn(),
	share: vi.fn(),
	checkPermissions: vi.fn(),
	requestPermissions: vi.fn(),
	readdir: vi.fn(),
	deleteFile: vi.fn()
}));

vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: dobles.esNativa } }));
vi.mock('@capacitor/filesystem', () => ({
	Directory: { Documents: 'DOCUMENTS' },
	Encoding: { UTF8: 'utf8' },
	Filesystem: {
		writeFile: dobles.writeFile,
		checkPermissions: dobles.checkPermissions,
		requestPermissions: dobles.requestPermissions,
		readdir: dobles.readdir,
		deleteFile: dobles.deleteFile
	}
}));
vi.mock('@capacitor/share', () => ({ Share: { share: dobles.share } }));

const visibilidad = vi.hoisted(() => {
	const escuchas = new Set<() => void>();
	return {
		visibilityState: 'visible' as DocumentVisibilityState,
		escuchas,
		addEventListener: vi.fn((_tipo: string, fn: () => void) => {
			escuchas.add(fn);
		}),
		removeEventListener: vi.fn((_tipo: string, fn: () => void) => {
			escuchas.delete(fn);
		})
	};
});

import { esperar } from '$lib/pruebas/esperar';
import { BaseDeDatos, db as basePredeterminada } from './db';
import { intentarCopiaAutomatica, leerUltimaCopia, vigilarCopias } from './copia-automatica';

const CLAVE = 'copia-automatica-ultima';
const AHORA = new Date(2026, 11, 26, 12, 0, 0).getTime();
const DIA_MS = 24 * 60 * 60 * 1000;

function memoriaLocal() {
	const datos = new Map<string, string>();
	return {
		datos,
		getItem: (clave: string) => datos.get(clave) ?? null,
		setItem: (clave: string, valor: string) => {
			datos.set(clave, valor);
		}
	};
}

let local: ReturnType<typeof memoriaLocal>;

async function crearBase() {
	const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);
	await base.ingredientes.add({
		id: 'harina',
		nombre: 'Harina',
		familia: 'peso',
		cantidadBase: 1000,
		precioCentavos: 500,
		creadoEn: 0
	});
	return base;
}

function archivo(name: string) {
	return { name, type: 'file' as const, size: 1, mtime: 0, uri: `file:///Documents/${name}` };
}

beforeEach(() => {
	vi.clearAllMocks();
	local = memoriaLocal();
	vi.stubGlobal('localStorage', local);
	dobles.esNativa.mockReturnValue(true);
	dobles.writeFile.mockResolvedValue({ uri: 'file:///Documents/copia.json' });
	dobles.checkPermissions.mockResolvedValue({ publicStorage: 'granted' });
	dobles.requestPermissions.mockResolvedValue({ publicStorage: 'denied' });
	dobles.readdir.mockResolvedValue({ files: [] });
	dobles.deleteFile.mockResolvedValue(undefined);
	dobles.share.mockResolvedValue(undefined);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

describe('copia automática', () => {
	it('sin fecha escribe en Documentos con la fecha local, guarda la fecha y no comparte', async () => {
		const base = await crearBase();

		await intentarCopiaAutomatica(base, AHORA);

		expect(dobles.checkPermissions).toHaveBeenCalledOnce();
		expect(dobles.writeFile).toHaveBeenCalledWith(
			expect.objectContaining({
				path: 'migarina-automatica-2026-12-26.json',
				directory: 'DOCUMENTS',
				encoding: 'utf8'
			})
		);
		const escrito = JSON.parse(dobles.writeFile.mock.calls[0][0].data) as {
			ingredientes: { id: string }[];
		};
		expect(escrito.ingredientes[0].id).toBe('harina');
		expect(dobles.share).not.toHaveBeenCalled();
		expect(local.getItem(CLAVE)).toBe(String(AHORA));
		await base.delete();
	});

	it.each([
		['seis días y veintitrés horas', String(AHORA - (7 * DIA_MS - 60 * 60 * 1000)), false],
		['siete días justos', String(AHORA - 7 * DIA_MS), true],
		['sin fecha', undefined, true],
		['una fecha futura', String(AHORA + DIA_MS), true],
		['un valor que no es un número', 'no-es-un-número', true]
	])('con %s, %s guarda', async (_caso, guardada, guarda) => {
		if (guardada !== undefined) local.setItem(CLAVE, guardada);
		const base = await crearBase();

		await intentarCopiaAutomatica(base, AHORA);

		if (guarda) expect(dobles.writeFile).toHaveBeenCalledOnce();
		else expect(dobles.writeFile).not.toHaveBeenCalled();
		await base.delete();
	});

	it('trata un valor inválido o futuro como si no hubiera una última copia', () => {
		local.setItem(CLAVE, String(AHORA - 1000));
		expect(leerUltimaCopia(AHORA)).toBe(AHORA - 1000);
		local.setItem(CLAVE, 'no-es-un-número');
		expect(leerUltimaCopia(AHORA)).toBeNull();
		local.setItem(CLAVE, String(AHORA + 1000));
		expect(leerUltimaCopia(AHORA)).toBeNull();
	});

	it('con cinco automáticas, borra solo la más vieja y recién después de escribir', async () => {
		const base = await crearBase();
		const archivos = new Set([
			'migarina-automatica-2026-12-22.json',
			'migarina-automatica-2026-12-23.json',
			'migarina-automatica-2026-12-24.json',
			'migarina-automatica-2026-12-25.json',
			'migarina-2026-12-20.json',
			'migarina-antes-de-importar-2026-12-20-183045.json',
			'migarina-automatica-2026-12-26 (1).json'
		]);
		const pasos: string[] = [];
		dobles.writeFile.mockImplementation(async ({ path }: { path: string }) => {
			pasos.push(`escribir:${path}`);
			archivos.add(path);
			return { uri: `file:///Documents/${path}` };
		});
		dobles.readdir.mockImplementation(async () => {
			pasos.push('listar');
			return { files: [...archivos].map(archivo) };
		});
		dobles.deleteFile.mockImplementation(async ({ path }: { path: string }) => {
			pasos.push(`borrar:${path}`);
			archivos.delete(path);
		});

		await intentarCopiaAutomatica(base, AHORA);

		expect(pasos).toEqual([
			'escribir:migarina-automatica-2026-12-26.json',
			'listar',
			'borrar:migarina-automatica-2026-12-22.json'
		]);
		expect(dobles.deleteFile).toHaveBeenCalledWith({
			path: 'migarina-automatica-2026-12-22.json',
			directory: 'DOCUMENTS'
		});
		expect(archivos.has('migarina-automatica-2026-12-26.json')).toBe(true);
		expect(archivos.has('migarina-2026-12-20.json')).toBe(true);
		expect(archivos.has('migarina-antes-de-importar-2026-12-20-183045.json')).toBe(true);
		expect(archivos.has('migarina-automatica-2026-12-26 (1).json')).toBe(true);
		await base.delete();
	});

	it('conserva la copia recién escrita aunque el reloj haya retrocedido', async () => {
		const base = await crearBase();
		const archivos = new Set([
			'migarina-automatica-2026-12-27.json',
			'migarina-automatica-2026-12-28.json',
			'migarina-automatica-2026-12-29.json',
			'migarina-automatica-2026-12-30.json'
		]);
		dobles.writeFile.mockImplementation(async ({ path }: { path: string }) => {
			archivos.add(path);
			return { uri: `file:///Documents/${path}` };
		});
		dobles.readdir.mockImplementation(async () => ({ files: [...archivos].map(archivo) }));
		dobles.deleteFile.mockImplementation(async ({ path }: { path: string }) => {
			archivos.delete(path);
		});

		await intentarCopiaAutomatica(base, AHORA);

		expect(archivos.has('migarina-automatica-2026-12-26.json')).toBe(true);
		expect(dobles.deleteFile).toHaveBeenCalledWith({
			path: 'migarina-automatica-2026-12-27.json',
			directory: 'DOCUMENTS'
		});
		expect(archivos.size).toBe(4);
		await base.delete();
	});

	it('sin datos no escribe ni pregunta el permiso', async () => {
		const base = new BaseDeDatos(`prueba-${crypto.randomUUID()}`);

		await intentarCopiaAutomatica(base, AHORA);

		expect(dobles.checkPermissions).not.toHaveBeenCalled();
		expect(dobles.writeFile).not.toHaveBeenCalled();
		expect(local.getItem(CLAVE)).toBeNull();
		await base.delete();
	});

	it('con el interruptor apagado no guarda ni borra las que hay', async () => {
		local.setItem('copia-automatica', '0');
		const base = await crearBase();

		await intentarCopiaAutomatica(base, AHORA);

		expect(dobles.writeFile).not.toHaveBeenCalled();
		expect(dobles.deleteFile).not.toHaveBeenCalled();
		await base.delete();
	});

	it('si falta el permiso no escribe ni lo pide', async () => {
		dobles.checkPermissions.mockResolvedValue({ publicStorage: 'denied' });
		const base = await crearBase();

		await intentarCopiaAutomatica(base, AHORA);

		expect(dobles.requestPermissions).not.toHaveBeenCalled();
		expect(dobles.writeFile).not.toHaveBeenCalled();
		expect(local.getItem(CLAVE)).toBeNull();
		await base.delete();
	});

	it('si falla la escritura no lanza, no guarda la fecha y reintenta la próxima vez', async () => {
		const base = await crearBase();
		dobles.writeFile.mockRejectedValueOnce(new Error('Sin espacio'));

		await expect(intentarCopiaAutomatica(base, AHORA)).resolves.toBeUndefined();
		expect(local.getItem(CLAVE)).toBeNull();
		expect(dobles.readdir).not.toHaveBeenCalled();

		dobles.writeFile.mockResolvedValueOnce({ uri: 'file:///Documents/copia.json' });
		await intentarCopiaAutomatica(base, AHORA);

		expect(dobles.writeFile).toHaveBeenCalledTimes(2);
		expect(local.getItem(CLAVE)).toBe(String(AHORA));
		await base.delete();
	});

	it('si falla listar conserva la copia y la fecha', async () => {
		const base = await crearBase();
		dobles.readdir.mockRejectedValue(new Error('Sin permiso de lectura'));

		await expect(intentarCopiaAutomatica(base, AHORA)).resolves.toBeUndefined();

		expect(dobles.writeFile).toHaveBeenCalledOnce();
		expect(local.getItem(CLAVE)).toBe(String(AHORA));
		await base.delete();
	});

	it('si falla borrar uno sigue borrando los demás', async () => {
		const base = await crearBase();
		const archivos = new Set([
			'migarina-automatica-2026-12-20.json',
			'migarina-automatica-2026-12-21.json',
			'migarina-automatica-2026-12-22.json',
			'migarina-automatica-2026-12-23.json',
			'migarina-automatica-2026-12-24.json'
		]);
		dobles.writeFile.mockImplementation(async ({ path }: { path: string }) => {
			archivos.add(path);
			return { uri: `file:///Documents/${path}` };
		});
		dobles.readdir.mockImplementation(async () => ({ files: [...archivos].map(archivo) }));
		dobles.deleteFile.mockImplementationOnce(async () => {
			throw new Error('No se pudo borrar');
		});
		dobles.deleteFile.mockResolvedValue(undefined);

		await expect(intentarCopiaAutomatica(base, AHORA)).resolves.toBeUndefined();

		expect(dobles.deleteFile).toHaveBeenCalledTimes(2);
		expect(dobles.deleteFile).toHaveBeenNthCalledWith(1, {
			path: 'migarina-automatica-2026-12-20.json',
			directory: 'DOCUMENTS'
		});
		expect(dobles.deleteFile).toHaveBeenNthCalledWith(2, {
			path: 'migarina-automatica-2026-12-21.json',
			directory: 'DOCUMENTS'
		});
		expect(local.getItem(CLAVE)).toBe(String(AHORA));
		await base.delete();
	});

	it('en el navegador no guarda copias automáticas', async () => {
		dobles.esNativa.mockReturnValue(false);
		const base = await crearBase();

		await intentarCopiaAutomatica(base, AHORA);
		const cortar = vigilarCopias();
		cortar();

		expect(dobles.checkPermissions).not.toHaveBeenCalled();
		expect(dobles.writeFile).not.toHaveBeenCalled();
		expect(local.getItem(CLAVE)).toBeNull();
		await base.delete();
	});

	it('dos intentos juntos escriben una sola vez', async () => {
		const base = await crearBase();
		let resolver!: (valor: { uri: string }) => void;
		dobles.writeFile.mockImplementationOnce(
			() =>
				new Promise((resolverEscritura) => {
					resolver = resolverEscritura;
				})
		);

		const primera = intentarCopiaAutomatica(base, AHORA);
		const segunda = intentarCopiaAutomatica(base, AHORA);
		await esperar(() => expect(dobles.writeFile).toHaveBeenCalledOnce());
		resolver({ uri: 'file:///Documents/copia.json' });
		await Promise.all([primera, segunda]);

		expect(dobles.writeFile).toHaveBeenCalledOnce();
		expect(local.getItem(CLAVE)).toBe(String(AHORA));
		await base.delete();
	});
});

describe('vigilarCopias', () => {
	beforeEach(async () => {
		await Promise.all([
			basePredeterminada.ingredientes.clear(),
			basePredeterminada.recetas.clear(),
			basePredeterminada.mercancias.clear(),
			basePredeterminada.pedidos.clear()
		]);
		await basePredeterminada.ingredientes.add({
			id: 'harina',
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 500,
			creadoEn: 0
		});
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
		vi.setSystemTime(AHORA);
		vi.stubGlobal('document', visibilidad);
		visibilidad.escuchas.clear();
		visibilidad.visibilityState = 'visible';
	});

	it('intenta guardar cinco segundos después de abrir', async () => {
		const cortar = vigilarCopias();

		await vi.advanceTimersByTimeAsync(4999);
		expect(dobles.writeFile).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		await esperar(() => expect(dobles.writeFile).toHaveBeenCalledOnce());

		cortar();
	});

	it('al ocultarse cancela el intento que espera y al volver lo programa de nuevo', async () => {
		const cortar = vigilarCopias();

		await vi.advanceTimersByTimeAsync(3000);
		visibilidad.visibilityState = 'hidden';
		for (const escucha of [...visibilidad.escuchas]) escucha();
		await vi.advanceTimersByTimeAsync(5000);
		expect(dobles.writeFile).not.toHaveBeenCalled();

		visibilidad.visibilityState = 'visible';
		for (const escucha of [...visibilidad.escuchas]) escucha();
		await vi.advanceTimersByTimeAsync(4999);
		expect(dobles.writeFile).not.toHaveBeenCalled();
		await vi.advanceTimersByTimeAsync(1);
		await esperar(() => expect(dobles.writeFile).toHaveBeenCalledOnce());

		cortar();
	});
});
