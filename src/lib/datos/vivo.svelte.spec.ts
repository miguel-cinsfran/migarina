import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { esperar } from '$lib/pruebas/esperar';
import { BaseDeDatos } from './db';
import Prueba from './vivo-prueba.svelte';

let numero = 0;
const bases: BaseDeDatos[] = [];

function baseNueva(): BaseDeDatos {
	const base = new BaseDeDatos(`prueba-vivo-${numero++}`);
	bases.push(base);
	return base;
}

function nombresDe(base: BaseDeDatos): () => Promise<string[]> {
	return async () => (await base.clientes.toArray()).map((cliente) => cliente.nombre).sort();
}

async function agregar(base: BaseDeDatos, nombre: string): Promise<void> {
	await base.clientes.add({ id: nombre, nombre, telefono: '', creadoEn: numero++ });
}

function texto(): string | null {
	return document.querySelector('[data-testid="valor"]')?.textContent ?? null;
}

afterEach(async () => {
	await Promise.all(bases.splice(0).map((base) => base.delete()));
});

describe('enVivo', () => {
	it('guarda el valor como indefinido hasta la primera lectura', async () => {
		let resolver!: (valor: string[]) => void;
		const vista = render(Prueba, {
			clave: `primera-${numero++}`,
			consulta: () => new Promise<string[]>((res) => (resolver = res))
		});

		await expect.element(page.getByTestId('valor')).toHaveTextContent('sin-valor');
		await esperar(() => expect(resolver).toBeTypeOf('function'));
		resolver(['María']);
		await esperar(() => expect(texto()).toBe('["María"]'));
		await vista.unmount();
	});

	it('reemite cuando cambia la base', async () => {
		const base = baseNueva();
		await agregar(base, 'María');
		const vista = render(Prueba, {
			clave: `cambio-${numero++}`,
			consulta: nombresDe(base)
		});

		await esperar(() => expect(texto()).toBe('["María"]'));
		await agregar(base, 'Juan');
		await esperar(() => expect(texto()).toBe('["Juan","María"]'));
		await vista.unmount();
	});

	it('reutiliza el último valor en un segundo montaje', async () => {
		const base = baseNueva();
		await agregar(base, 'María');
		const clave = `reuso-${numero++}`;
		const primera = render(Prueba, { clave, consulta: nombresDe(base) });
		await esperar(() => expect(texto()).toBe('["María"]'));
		await primera.unmount();

		let resolver!: (valor: string[]) => void;
		const segunda = render(Prueba, {
			clave,
			consulta: () => new Promise<string[]>((res) => (resolver = res))
		});
		await expect.element(page.getByTestId('valor')).toHaveTextContent('["María"]');
		await esperar(() => expect(resolver).toBeTypeOf('function'));
		resolver([]);
		await segunda.unmount();
	});

	it('corta la suscripción cuando se desmonta la última pantalla', async () => {
		const base = baseNueva();
		await agregar(base, 'María');
		const clave = `corte-${numero++}`;
		const primera = render(Prueba, { clave, consulta: nombresDe(base) });
		await esperar(() => expect(texto()).toBe('["María"]'));
		await primera.unmount();

		await agregar(base, 'Juan');
		await new Promise((res) => setTimeout(res, 30));

		let resolver!: (valor: string[]) => void;
		const segunda = render(Prueba, {
			clave,
			consulta: () => new Promise<string[]>((res) => (resolver = res))
		});
		await expect.element(page.getByTestId('valor')).toHaveTextContent('["María"]');
		expect(texto()).toBe('["María"]');
		await esperar(() => expect(resolver).toBeTypeOf('function'));
		resolver([]);
		await segunda.unmount();
	});
});
