import { z } from 'zod';

export const REPOSITORIO = 'miguel-cinsfran/migarina';

export interface Publicada {
	version: string;
	novedades: string[];
	url: string;
	sha256: string;
	tamano: number;
}

export type Resultado =
	{ tipo: 'publicada'; publicada: Publicada } | { tipo: 'ninguna' } | { tipo: 'fallo' };

const ESQUEMA = z.object({
	tag_name: z.string(),
	body: z.string().nullable(),
	assets: z.array(
		z.object({
			name: z.string(),
			size: z.number(),
			digest: z.string().nullable().optional(),
			browser_download_url: z.string()
		})
	)
});

const HUELLA = /^sha256:[0-9a-fA-F]{64}$/;
const PREFIJO_DESCARGA = `https://github.com/${REPOSITORIO}/releases/download/`;

function novedadesDe(body: string | null): string[] {
	if (body === null) return [];
	const puntos: string[] = [];
	let actual: string[] | null = null;
	for (const lineaCruda of body.split(/\r?\n/)) {
		const linea = lineaCruda.trim();
		if (linea === '' || /^#{1,6}\s/.test(linea)) {
			if (actual !== null) {
				puntos.push(actual.join(' '));
				actual = null;
			}
			continue;
		}
		const punto = /^[-*]\s+(.*)$/.exec(linea);
		if (punto) {
			if (actual !== null) puntos.push(actual.join(' '));
			actual = [punto[1]];
		} else if (actual !== null) {
			actual.push(linea);
		}
	}
	if (actual !== null) puntos.push(actual.join(' '));
	return puntos.map((punto) => punto.replace(/\*\*|`/g, '').trim()).filter((punto) => punto !== '');
}

export async function traerPublicada(
	buscar: typeof fetch = fetch,
	esperaMs = 10000
): Promise<Resultado> {
	const control = new AbortController();
	const temporizador = setTimeout(() => control.abort(), esperaMs);
	try {
		const respuesta = await buscar(`https://api.github.com/repos/${REPOSITORIO}/releases/latest`, {
			signal: control.signal
		});
		if (respuesta.status === 404) return { tipo: 'ninguna' };
		if (!respuesta.ok) return { tipo: 'fallo' };
		const datos = ESQUEMA.safeParse(await respuesta.json());
		if (!datos.success) return { tipo: 'fallo' };
		const asset = datos.data.assets.find(
			(archivo) =>
				archivo.name.endsWith('.apk') &&
				typeof archivo.digest === 'string' &&
				HUELLA.test(archivo.digest) &&
				archivo.browser_download_url.startsWith(PREFIJO_DESCARGA)
		);
		if (!asset || asset.digest === null || asset.digest === undefined) return { tipo: 'fallo' };
		return {
			tipo: 'publicada',
			publicada: {
				version: datos.data.tag_name.replace(/^v/, ''),
				novedades: novedadesDe(datos.data.body),
				url: asset.browser_download_url,
				sha256: asset.digest.slice(7).toLowerCase(),
				tamano: asset.size
			}
		};
	} catch {
		return { tipo: 'fallo' };
	} finally {
		clearTimeout(temporizador);
	}
}
