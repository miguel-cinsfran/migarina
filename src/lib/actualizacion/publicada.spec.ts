import { describe, expect, it, vi } from 'vitest';
import { traerPublicada } from './publicada';

const HUELLA = 'a'.repeat(64);
const URL_BASE = 'https://api.github.com/repos/miguel-cinsfran/migarina/releases/latest';
const URL_APK = 'https://github.com/miguel-cinsfran/migarina/releases/download/v0.9.0/migarina.apk';

function respuesta(datos: unknown, status = 200): Response {
	return {
		ok: status >= 200 && status < 300,
		status,
		json: vi.fn(async () => datos)
	} as unknown as Response;
}

function lanzamiento(cambios: Record<string, unknown> = {}) {
	return {
		tag_name: 'v0.9.0',
		body: null,
		assets: [
			{
				name: 'migarina.apk',
				size: 1234567,
				digest: `sha256:${HUELLA.toUpperCase()}`,
				browser_download_url: URL_APK
			}
		],
		...cambios
	};
}

function buscarFalso(entregar: (url: string, signal?: AbortSignal | null) => Promise<Response>): {
	buscar: typeof fetch;
	urls: string[];
} {
	const urls: string[] = [];
	const buscar: typeof fetch = (entrada, iniciar) => {
		const url = String(entrada);
		urls.push(url);
		return entregar(url, iniciar?.signal);
	};
	return { buscar, urls };
}

describe('traerPublicada', () => {
	it('pide la última versión y devuelve la huella y las novedades limpias', async () => {
		const { buscar, urls } = buscarFalso(async () =>
			respuesta(
				lanzamiento({
					body: [
						'# Novedades',
						'',
						'- **Primera** con `código`',
						'  y más texto',
						'* Segunda',
						'## Otra sección',
						'- Tercera',
						'',
						'texto suelto'
					].join('\n')
				})
			)
		);

		expect(await traerPublicada(buscar)).toEqual({
			tipo: 'publicada',
			publicada: {
				version: '0.9.0',
				novedades: ['Primera con código y más texto', 'Segunda', 'Tercera'],
				url: URL_APK,
				sha256: HUELLA,
				tamano: 1234567
			}
		});
		expect(urls).toEqual([URL_BASE]);
	});

	it('devuelve ninguna cuando todavía no se publicó nada', async () => {
		const { buscar } = buscarFalso(async () => respuesta({ message: 'Not Found' }, 404));
		await expect(traerPublicada(buscar)).resolves.toEqual({ tipo: 'ninguna' });
	});

	it('devuelve fallo con una respuesta rota', async () => {
		const { buscar } = buscarFalso(async () => respuesta({ tag_name: 'v0.9.0', assets: 'no' }));
		await expect(traerPublicada(buscar)).resolves.toEqual({ tipo: 'fallo' });
	});

	it('devuelve fallo cuando ningún archivo trae una huella válida', async () => {
		const { buscar } = buscarFalso(async () =>
			respuesta(
				lanzamiento({
					assets: [
						{ name: 'migarina.apk', size: 10, digest: null, browser_download_url: URL_APK },
						{
							name: 'migarina.apk',
							size: 10,
							digest: 'md5:1234',
							browser_download_url: URL_APK
						}
					]
				})
			)
		);
		await expect(traerPublicada(buscar)).resolves.toEqual({ tipo: 'fallo' });
	});

	it('devuelve fallo cuando la dirección es de otro repositorio', async () => {
		const { buscar } = buscarFalso(async () =>
			respuesta(
				lanzamiento({
					assets: [
						{
							name: 'migarina.apk',
							size: 10,
							digest: `sha256:${HUELLA}`,
							browser_download_url: 'https://github.com/otro/repo/releases/download/v1/migarina.apk'
						}
					]
				})
			)
		);
		await expect(traerPublicada(buscar)).resolves.toEqual({ tipo: 'fallo' });
	});

	it('toma el primer apk válido y deja pasar los demás', async () => {
		const segunda = 'https://github.com/miguel-cinsfran/migarina/releases/download/v0.9.0/otra.apk';
		const { buscar } = buscarFalso(async () =>
			respuesta(
				lanzamiento({
					assets: [
						{
							name: 'notas.txt',
							size: 10,
							digest: `sha256:${HUELLA}`,
							browser_download_url: URL_APK
						},
						{ name: 'migarina.apk', size: 10, digest: null, browser_download_url: URL_APK },
						{
							name: 'migarina.apk',
							size: 99,
							digest: `sha256:${HUELLA}`,
							browser_download_url: segunda
						}
					]
				})
			)
		);
		expect(await traerPublicada(buscar)).toEqual({
			tipo: 'publicada',
			publicada: {
				version: '0.9.0',
				novedades: [],
				url: segunda,
				sha256: HUELLA,
				tamano: 99
			}
		});
	});

	it('devuelve fallo sin lanzar cuando la red rechaza o se corta por tiempo', async () => {
		const rechaza = buscarFalso(async () => Promise.reject(new Error('sin conexión')));
		await expect(traerPublicada(rechaza.buscar)).resolves.toEqual({ tipo: 'fallo' });

		const sinRespuesta = buscarFalso(
			(_url, signal) =>
				new Promise((_resolver, rechazar) => {
					signal?.addEventListener('abort', () => rechazar(new Error('tiempo agotado')));
				})
		);
		await expect(traerPublicada(sinRespuesta.buscar, 20)).resolves.toEqual({ tipo: 'fallo' });
	});
});
