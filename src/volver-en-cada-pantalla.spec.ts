import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = process.cwd();
const RUTAS = join(RAIZ, 'src', 'routes');
const RAICES_DE_BARRA = new Set([
	'src/routes/+page.svelte',
	'src/routes/pedidos/+page.svelte',
	'src/routes/recetas/+page.svelte',
	'src/routes/compras/+page.svelte',
	'src/routes/ajustes/+page.svelte'
]);

function listarPaginas(directorio: string): string[] {
	const encontrados: string[] = [];
	for (const entrada of readdirSync(directorio, { withFileTypes: true })) {
		const ruta = join(directorio, entrada.name);
		if (entrada.isDirectory()) encontrados.push(...listarPaginas(ruta));
		else if (entrada.isFile() && entrada.name === '+page.svelte') encontrados.push(ruta);
	}
	return encontrados;
}

const DESTINOS_NUEVOS: Record<string, string> = {
	'src/routes/clientes/+page.svelte': '/pedidos',
	'src/routes/lista-de-precios/+page.svelte': '/pedidos',
	'src/routes/pedidos/pendientes/+page.svelte': '/pedidos',
	'src/routes/pedidos/por-cobrar/+page.svelte': '/pedidos',
	'src/routes/pedidos/entregados/+page.svelte': '/pedidos',
	'src/routes/pedidos/nuevo/+page.svelte': '/pedidos',
	'src/routes/pedidos/[id]/+page.svelte': '/pedidos',
	'src/routes/pedidos/[id]/editar/+page.svelte': '/pedidos',
	'src/routes/pedidos/[id]/productos/+page.svelte': '/pedidos',
	'src/routes/ingredientes/+page.svelte': '/compras',
	'src/routes/mercancias/+page.svelte': '/compras',
	'src/routes/mercado/+page.svelte': '/compras'
};

describe('botón Volver', () => {
	it('toda pantalla que no es raíz de la barra lleva BotonVolver o EdicionDeReceta', () => {
		const faltan = listarPaginas(RUTAS)
			.map((ruta) => ({
				ruta: relative(RAIZ, ruta).split(sep).join('/'),
				fuente: readFileSync(ruta, 'utf8')
			}))
			.filter(({ ruta, fuente }) => {
				if (RAICES_DE_BARRA.has(ruta)) return false;
				return (
					!fuente.includes('<BotonVolver') &&
					!fuente.includes('<EdicionDeReceta') &&
					!fuente.includes('<PantallaDePedidos')
				);
			})
			.map(({ ruta }) => ruta);

		expect(faltan, `Pantallas sin Volver: ${faltan.join(', ')}`).toEqual([]);
	});

	it('cada pantalla mudada vuelve a la lista de su pestaña', () => {
		for (const [ruta, destino] of Object.entries(DESTINOS_NUEVOS)) {
			const fuente = readFileSync(join(RAIZ, ruta), 'utf8');
			expect(
				fuente.includes('<PantallaDePedidos') ||
					fuente.includes(`<BotonVolver destino="${destino}"`),
				ruta
			).toBe(true);
		}
		expect(
			readFileSync(join(RAIZ, 'src/lib/componentes/PantallaDePedidos.svelte'), 'utf8')
		).toContain('<BotonVolver destino="/pedidos"');
		expect(readFileSync(join(RAIZ, 'src/routes/ingredientes/+page.svelte'), 'utf8')).not.toContain(
			'/mercado'
		);
	});
});
