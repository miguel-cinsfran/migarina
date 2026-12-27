import '../../app.css';
import { Capacitor } from '@capacitor/core';
import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import axe from 'axe-core';
import { obtenerAvisoVisible, resetearAvisoVisible } from '$lib/a11y/avisar.svelte';
import { db } from '$lib/datos/db';
import { VERSION_EXPORTE } from '$lib/datos/esquema';
import { M } from '$lib/mensajes/ui';
import { esperar } from '$lib/pruebas/esperar';
import { nombreDeArchivo } from '$lib/datos/respaldo';
import { fechaLarga } from '$lib/interfaz/fechas';
import Respaldo from './Respaldo.svelte';

const dobles = vi.hoisted(() => ({
	guardarCopiaPrevia: vi.fn(),
	aplicarImportacion: vi.fn(),
	guardarArchivo: vi.fn(),
	intentarCopiaAutomatica: vi.fn(),
	leerUltimaCopia: vi.fn(),
	anunciarPolite: vi.fn(),
	anunciarConFocoQuieto: vi.fn(),
	anunciarAssertive: vi.fn()
}));

const esNativa = vi.spyOn(Capacitor, 'isNativePlatform');
const permisos = vi.hoisted(() => vi.fn());
vi.mock('@capacitor/filesystem', async (importOriginal) => ({
	...(await importOriginal<typeof import('@capacitor/filesystem')>()),
	Filesystem: { checkPermissions: permisos }
}));

vi.mock('$lib/datos/respaldo', async (importOriginal) => ({
	...(await importOriginal<typeof import('$lib/datos/respaldo')>()),
	guardarCopiaPrevia: dobles.guardarCopiaPrevia,
	aplicarImportacion: dobles.aplicarImportacion,
	guardarArchivo: dobles.guardarArchivo
}));

vi.mock('$lib/datos/copia-automatica', () => ({
	intentarCopiaAutomatica: dobles.intentarCopiaAutomatica,
	leerUltimaCopia: dobles.leerUltimaCopia
}));

vi.mock('$lib/a11y/live-region', () => ({
	anunciarPolite: dobles.anunciarPolite,
	anunciarConFocoQuieto: dobles.anunciarConFocoQuieto,
	anunciarAssertive: dobles.anunciarAssertive,
	hayAvisoEnEspera: () => false
}));

function archivoDePrueba(
	fechaExportacion = new Date(2026, 11, 20).getTime(),
	pedidos = 0,
	recetas = 0,
	ingredientes = 0,
	mercancias = 0
) {
	return {
		version: VERSION_EXPORTE,
		fechaExportacion,
		ingredientes: Array.from({ length: ingredientes }, (_, i) => ({
			id: `i${i}`,
			nombre: 'Harina',
			familia: 'peso',
			cantidadBase: 1000,
			precioCentavos: 500,
			creadoEn: 0
		})),
		cambiosDePrecio: [],
		recetas: Array.from({ length: recetas }, (_, i) => ({
			id: `r${i}`,
			nombre: 'Galletas',
			piezas: 12,
			recargoPorciento: null,
			preparacion: '',
			creadoEn: 0
		})),
		lineasDeReceta: [],
		mercancias: Array.from({ length: mercancias }, (_, i) => ({
			id: `m${i}`,
			nombre: 'Platos',
			recargoPorciento: null,
			creadoEn: 0
		})),
		compras: [],
		gastosDeCompra: [],
		gastosDeReceta: [],
		ajustes: [],
		clientes: [],
		pedidos: Array.from({ length: pedidos }, (_, i) => ({
			id: `p${i}`,
			clienteId: null,
			fechaEntrega: '',
			pagos: [],
			notas: '',
			estado: 'pendiente',
			creadoEn: 0,
			entregadoEn: null
		})),
		lineasDePedido: [],
		decoraciones: [],
		decoracionesDeReceta: []
	};
}

const RESPALDO_VALIDO = JSON.stringify(archivoDePrueba());
const NOMBRE_COPIA = 'migarina-antes-de-importar-2026-12-20-183045.json';

function elegir(texto: string, nombre = 'respaldo.json'): HTMLInputElement {
	const entrada = document.querySelector<HTMLInputElement>('#archivo-respaldo')!;
	const archivo = new File([texto], nombre, { type: 'application/json' });
	Object.defineProperty(entrada, 'files', { value: [archivo] });
	entrada.focus();
	entrada.dispatchEvent(new Event('change', { bubbles: true }));
	return entrada;
}

describe('Respaldo', () => {
	let orden: string[] = [];

	beforeEach(() => {
		resetearAvisoVisible();
		vi.clearAllMocks();
		localStorage.clear();
		esNativa.mockReturnValue(false);
		permisos.mockResolvedValue({ publicStorage: 'granted' });
		dobles.intentarCopiaAutomatica.mockResolvedValue(undefined);
		dobles.leerUltimaCopia.mockReturnValue(null);
		orden = [];
		dobles.guardarCopiaPrevia.mockImplementation(async () => {
			orden.push('copia');
			return NOMBRE_COPIA;
		});
		dobles.aplicarImportacion.mockImplementation(async () => {
			orden.push('importar');
		});
	});

	it('tiene un campo de archivo etiquetado y no importa al elegirlo', async () => {
		render(Respaldo);
		await expect.element(page.getByLabelText('Archivo de respaldo')).toBeInTheDocument();
		elegir(RESPALDO_VALIDO);
		await expect
			.element(page.getByText('Importar reemplaza todos los datos guardados.', { exact: true }))
			.toBeInTheDocument();
		expect(dobles.aplicarImportacion).not.toHaveBeenCalled();
	});

	it('acepta json con tipo generico de Android y por extension', async () => {
		render(Respaldo);
		const entrada = document.querySelector<HTMLInputElement>('#archivo-respaldo');
		expect(entrada?.getAttribute('accept')).toBe('application/json,application/octet-stream,.json');
	});

	it('no deshabilita botones y no tiene violaciones de accesibilidad', async () => {
		render(Respaldo);
		expect(document.querySelectorAll('button[disabled]')).toHaveLength(0);
		const resultado = await axe.run(document.body);
		expect(resultado.violations).toEqual([]);
	});

	it('pone Cancelar antes que Sí, reemplazar todo en el DOM', async () => {
		render(Respaldo);
		elegir(RESPALDO_VALIDO);
		await expect.element(page.getByRole('button', { name: 'Cancelar' })).toBeInTheDocument();
		const ordenBotones = [...document.querySelectorAll('button')].map((boton) =>
			boton.textContent?.trim()
		);
		const cancelar = ordenBotones.findIndex((texto) => texto === 'Cancelar');
		const confirmar = ordenBotones.findIndex((texto) => texto?.includes('Sí, reemplazar todo'));
		expect(cancelar).toBeGreaterThanOrEqual(0);
		expect(confirmar).toBeGreaterThanOrEqual(0);
		expect(cancelar).toBeLessThan(confirmar);
	});

	it('con título muestra el encabezado', async () => {
		render(Respaldo, { mostrarTitulo: true });
		await expect.element(page.getByRole('heading', { name: 'Respaldo' })).toBeInTheDocument();
	});

	it('sin título esconde el encabezado y nombra la sección con el mismo texto', async () => {
		render(Respaldo, { mostrarTitulo: false });
		await expect.element(page.getByRole('heading', { name: 'Respaldo' })).not.toBeInTheDocument();
		await expect.element(page.getByRole('region', { name: 'Respaldo' })).toBeInTheDocument();
	});

	it('el botón del selector tiene el borde de 2 px del acento', () => {
		render(Respaldo);
		const entrada = document.querySelector<HTMLInputElement>('#archivo-respaldo')!;
		const boton = getComputedStyle(entrada, '::file-selector-button');
		expect(boton.borderTopWidth).toBe('2px');
		const sonda = document.createElement('span');
		sonda.style.color = 'var(--color-accent)';
		document.body.appendChild(sonda);
		expect(boton.borderTopColor).toBe(getComputedStyle(sonda).color);
		sonda.remove();
	});

	it.each([
		['cortado', '{"version": 4, "ingredientes":', M.respaldo.errorFormato],
		['ajeno', '{"hola": "mundo"}', M.respaldo.errorFormato],
		[
			'de versión nueva',
			JSON.stringify({ version: VERSION_EXPORTE + 1, extra: 1 }),
			M.respaldo.errorVersion
		]
	])('con archivo %s avisa en español y no muestra reemplazar', async (_caso, texto, aviso) => {
		render(Respaldo);
		const entrada = elegir(texto);
		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(aviso));
		expect(entrada.value).toBe('');
		expect(page.getByRole('button', { name: M.respaldo.botonReemplazar }).query()).toBeNull();
	});

	it('si no se puede leer el archivo avisa formato y vacía el campo', async () => {
		render(Respaldo);
		const entrada = document.querySelector<HTMLInputElement>('#archivo-respaldo')!;
		const archivo = new File(['respaldo'], 'en-la-nube.json', { type: 'application/json' });
		archivo.text = () => Promise.reject(new Error('Archivo no disponible'));
		Object.defineProperty(entrada, 'files', { value: [archivo] });
		entrada.focus();
		entrada.dispatchEvent(new Event('change', { bubbles: true }));
		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(M.respaldo.errorFormato));
		expect(obtenerAvisoVisible()?.tipo).toBe('error');
		expect(entrada.value).toBe('');
		expect(page.getByRole('button', { name: M.respaldo.botonReemplazar }).query()).toBeNull();
	});

	it('al elegir un archivo bueno dice la fecha y cuánto trae, una sola vez y sin mover el foco', async () => {
		render(Respaldo);
		const texto = M.respaldo.contenido('20 de diciembre de 2026', 12, 1, 20, 3);
		const entrada = elegir(
			JSON.stringify(archivoDePrueba(new Date(2026, 11, 20).getTime(), 12, 1, 20, 3))
		);
		await expect.element(page.getByText(texto, { exact: true })).toBeInTheDocument();
		await expect
			.element(page.getByText('Importar reemplaza todos los datos guardados.', { exact: true }))
			.toBeInTheDocument();
		expect(dobles.anunciarPolite).toHaveBeenCalledTimes(1);
		expect(dobles.anunciarPolite).toHaveBeenCalledWith(texto);
		expect(document.activeElement).toBe(entrada);
		expect(document.querySelector('label')?.getAttribute('aria-hidden')).toBe('true');
		const resultado = await axe.run(document.body);
		expect(resultado.violations).toEqual([]);
	});

	it('con la copia previa fallando el primer toque no cambia la base y el segundo sí', async () => {
		render(Respaldo);
		elegir(RESPALDO_VALIDO);
		dobles.guardarCopiaPrevia.mockRejectedValueOnce(new Error('Sin permiso'));
		const antes = await db.ingredientes.count();

		await page.getByRole('button', { name: M.respaldo.botonReemplazar }).click();
		await esperar(() => expect(obtenerAvisoVisible()?.mensaje).toBe(M.respaldo.errorCopiaPrevia));
		expect(dobles.aplicarImportacion).not.toHaveBeenCalled();
		expect(document.querySelectorAll('button[disabled]')).toHaveLength(0);
		expect(await db.ingredientes.count()).toBe(antes);

		await page.getByRole('button', { name: M.respaldo.botonReemplazar }).click();
		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.respaldo.respaldoImportado(0, 0))
		);
		expect(dobles.guardarCopiaPrevia).toHaveBeenCalledTimes(1);
		expect(dobles.aplicarImportacion).toHaveBeenCalledTimes(1);
	});

	it('en el camino normal guarda la copia antes de vaciar la base y lo dice', async () => {
		render(Respaldo);
		elegir(RESPALDO_VALIDO);

		await page.getByRole('button', { name: M.respaldo.botonReemplazar }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.respaldo.importadoConCopia(0, 0, NOMBRE_COPIA))
		);
		expect(orden).toEqual(['copia', 'importar']);
	});

	it('al exportar en el teléfono dice que se guardó en Documentos', async () => {
		render(Respaldo);
		const nombre = nombreDeArchivo(Date.now());
		dobles.guardarArchivo.mockResolvedValue('documentos');

		await page.getByRole('button', { name: M.respaldo.botonExportar }).click();

		await esperar(() =>
			expect(obtenerAvisoVisible()?.mensaje).toBe(M.respaldo.respaldoEnDocumentos(nombre))
		);
	});

	it('en el teléfono muestra el interruptor encendido con su detalle, sin copia y en orden', async () => {
		esNativa.mockReturnValue(true);
		render(Respaldo);

		const interruptor = page.getByRole('switch', {
			name: M.respaldo.automatica,
			exact: true
		});
		await expect.element(interruptor).toHaveAttribute('aria-checked', 'true');
		await expect.element(interruptor).toHaveAccessibleDescription(M.respaldo.automaticaDetalle);
		const fecha = page.getByText(M.respaldo.sinAutomatica, { exact: true });
		await expect.element(fecha).toBeInTheDocument();

		const ordenDeLectura = [
			page.getByText(M.respaldo.descripcion, { exact: true }).element(),
			page.getByRole('button', { name: M.respaldo.botonExportar }).element(),
			interruptor.element(),
			fecha.element(),
			document.querySelector('#archivo-respaldo') as HTMLElement
		];
		for (let indice = 1; indice < ordenDeLectura.length; indice += 1) {
			expect(
				ordenDeLectura[indice - 1].compareDocumentPosition(ordenDeLectura[indice]) &
					Node.DOCUMENT_POSITION_FOLLOWING
			).toBeTruthy();
		}
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('muestra la última copia y al apagar el interruptor no guarda ni la borra', async () => {
		esNativa.mockReturnValue(true);
		const ultima = new Date(2026, 11, 20, 12, 0, 0).getTime();
		dobles.leerUltimaCopia.mockReturnValue(ultima);
		render(Respaldo);

		const interruptor = page.getByRole('switch', {
			name: M.respaldo.automatica,
			exact: true
		});
		const texto = M.respaldo.ultimaAutomatica(fechaLarga(ultima));
		await expect.element(page.getByText(texto, { exact: true })).toBeInTheDocument();

		await interruptor.click();

		await expect.element(interruptor).toHaveAttribute('aria-checked', 'false');
		expect(localStorage.getItem('copia-automatica')).toBe('0');
		expect(dobles.intentarCopiaAutomatica).not.toHaveBeenCalled();
		await expect.element(page.getByText(texto, { exact: true })).toBeInTheDocument();
	});

	it('al encenderlo intenta guardar y actualiza la fecha cuando termina, sin mover el foco', async () => {
		esNativa.mockReturnValue(true);
		localStorage.setItem('copia-automatica', '0');
		let resolver!: () => void;
		dobles.intentarCopiaAutomatica.mockImplementation(
			() =>
				new Promise<void>((resolverIntento) => {
					resolver = resolverIntento;
				})
		);
		render(Respaldo);

		const interruptor = page.getByRole('switch', {
			name: M.respaldo.automatica,
			exact: true
		});
		await expect.element(interruptor).toHaveAttribute('aria-checked', 'false');
		expect(page.getByText(M.respaldo.sinAutomatica, { exact: true }).query()).toBeNull();

		await interruptor.click();
		await expect.element(interruptor).toHaveAttribute('aria-checked', 'true');
		expect(localStorage.getItem('copia-automatica')).toBe('1');
		expect(dobles.intentarCopiaAutomatica).toHaveBeenCalledOnce();
		await expect
			.element(page.getByText(M.respaldo.sinAutomatica, { exact: true }))
			.toBeInTheDocument();
		expect(document.activeElement).toBe(interruptor.element());

		const ultima = new Date(2026, 11, 20, 12, 0, 0).getTime();
		dobles.leerUltimaCopia.mockReturnValue(ultima);
		resolver();
		const texto = M.respaldo.ultimaAutomatica(fechaLarga(ultima));
		await expect.element(page.getByText(texto, { exact: true })).toBeInTheDocument();
		expect(document.activeElement).toBe(interruptor.element());
	});

	it('en Android 10 o anterior avisa que no puede guardar y no ofrece la copia automática', async () => {
		esNativa.mockReturnValue(true);
		permisos.mockResolvedValue({ publicStorage: 'prompt' });
		render(Respaldo);

		await expect.element(page.getByText(M.respaldo.androidViejo)).toBeInTheDocument();
		expect(page.getByRole('switch', { name: M.respaldo.automatica }).query()).toBeNull();
		expect((await axe.run(document.body)).violations).toEqual([]);
	});

	it('desde Android 11 no muestra el aviso de Android viejo', async () => {
		esNativa.mockReturnValue(true);
		render(Respaldo);

		await expect.element(page.getByRole('switch', { name: M.respaldo.automatica })).toBeVisible();
		expect(permisos).toHaveBeenCalled();
		expect(page.getByText(M.respaldo.androidViejo).query()).toBeNull();
	});

	it('en el navegador no muestra el interruptor ni copias automáticas', () => {
		esNativa.mockReturnValue(false);
		dobles.leerUltimaCopia.mockReturnValue(new Date(2026, 11, 20, 12, 0, 0).getTime());
		render(Respaldo);

		expect(page.getByRole('switch', { name: M.respaldo.automatica }).query()).toBeNull();
		expect(document.body.textContent).not.toContain(M.respaldo.automatica);
		expect(document.body.textContent).not.toContain(M.respaldo.automaticaDetalle);
		expect(document.body.textContent).not.toContain(M.respaldo.sinAutomatica);
	});
});
