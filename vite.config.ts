import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';
import { playwright } from '@vitest/browser-playwright';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';

export default defineConfig({
	// Las carpetas de trabajo comparten node_modules, así que cada una necesita su propia caché de Vite.
	cacheDir: '.cache-vite',
	plugins: [
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// fallback: la app vive dentro de una WebView y navega del lado del
			// cliente, sin servidor que resuelva rutas.
			adapter: adapter({ fallback: 'index.html' })
		})
	],
	test: {
		// Con 3 la suite no tarda más que con uno por hilo y deja libre la máquina.
		maxWorkers: 3,
		expect: { requireAssertions: true },
		// Con la PC cargada, Chromium tarda más del minuto de fábrica en conectar.
		// Vitest lee este plazo de aquí y no del proyecto client.
		browser: { connectTimeout: 240_000 },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					browser: {
						enabled: true,
						provider: playwright(),
						instances: [{ browser: 'chromium', headless: true }]
					},
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**'],
					setupFiles: ['./src/lib/pruebas/almacenamiento-limpio.ts']
				}
			},

			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
