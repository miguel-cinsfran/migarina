import 'fake-indexeddb/auto';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { goto } from '$app/navigation';
import { actualizaciones } from '$lib/actualizacion/actualizaciones.svelte';
import { db } from '$lib/datos/db';
import { guardarAjustes, obtenerAjustes } from '$lib/datos/consultas';
import { nombreDeMoneda } from '$lib/dominio/monedas';
import { leerAspecto } from '$lib/aspecto/aspecto';
import { etiquetaDeAspecto } from '$lib/interfaz/etiquetas';
import { M } from '$lib/mensajes/ui';
import { AJUSTES } from '$lib/preferencias/ajustes';
import { enfocarLlegada, prepararLlegada, resetearSupresionAnuncioDeRuta } from '$lib/a11y/foco';
import { MEDIDAS_DE_FABRICA } from '$lib/dominio/medidas';
import { esperar } from '$lib/pruebas/esperar';
import { version } from '../../../package.json';
import Pagina from './+page.svelte';

vi.mock('$app/navigation', () => ({ goto: vi.fn(() => Promise.resolve()) }));

const vistas: ReturnType<typeof render>[] = [];

async function montar() {
	await db.open();
	vistas.push(render(Pagina));
	await esperar(() =>
		expect(document.querySelectorAll('section[aria-labelledby]')).toHaveLength(4)
	);
	return await obtenerAjustes(db);
}

afterEach(async () => {
	for (const vista of vistas.splice(0)) await vista.unmount();
	await db.open();
	await guardarAjustes(db, { negocio: undefined });
	localStorage.clear();
	await guardarAjustes(db, { medidas: MEDIDAS_DE_FABRICA });
	prepararLlegada(null);
	resetearSupresionAnuncioDeRuta();
	vi.clearAllMocks();
});

describe('índice de ajustes', () => {
	it('agrupa las filas en cuatro secciones con el orden pedido y los valores de hoy', async () => {
		const ajustes = await montar();
		const grupos = [...document.querySelectorAll('section[aria-labelledby]')].map((seccion) => ({
			titulo: seccion.querySelector('h2')?.textContent,
			filas: [...seccion.querySelectorAll('ul li button')].map((boton) =>
				boton.getAttribute('aria-label')
			)
		}));

		expect(grupos).toEqual([
			{
				titulo: 'Precios y pedidos',
				filas: [
					M.ajustes.nombreDeFila(M.ajustes.negocioTitulo, M.ajustes.sinNegocio),
					M.ajustes.nombreDeFila(
						M.ajustes.preciosTitulo,
						M.ajustes.valorPrecios(nombreDeMoneda(ajustes.moneda.codigo), ajustes.recargoPorciento)
					),
					M.ajustes.nombreDeFila(
						M.medidas.titulo,
						M.medidas.valorUso(ajustes.medidas?.uso ?? MEDIDAS_DE_FABRICA.uso)
					),
					M.ajustes.nombreDeFila(M.ajustes.trabajoTitulo, M.ajustes.sinTrabajo),
					M.ajustes.nombreDeFila(
						M.ajustes.recordatoriosTitulo,
						M.ajustes.valorRecordatorios(
							ajustes.recordatorios.entregas,
							ajustes.recordatorios.cobros,
							ajustes.recordatorios.respaldo
						)
					)
				]
			},
			{
				titulo: 'Aspecto y sonido',
				filas: [
					M.ajustes.nombreDeFila(M.ajustes.aspecto.titulo, etiquetaDeAspecto(leerAspecto())),
					M.ajustes.nombreDeFila(M.ajustes.sonidosTitulo, M.ajustes.valorSonidos(ajustes.sonidos)),
					M.ajustes.nombreDeFila(
						M.ajustes.musica.titulo,
						M.ajustes.musica.valor(
							AJUSTES.musica.activada.leer(),
							Math.round(AJUSTES.musica.volumen.leer() * 100)
						)
					),
					M.ajustes.nombreDeFila(
						M.ajustes.miga.titulo,
						M.ajustes.miga.valor(AJUSTES.miga.sonidos.leer(), AJUSTES.miga.movimiento.leer())
					)
				]
			},
			{ titulo: 'Tus datos', filas: [M.ajustes.respaldoTitulo] },
			{
				titulo: 'Información',
				filas: [
					M.ajustes.nombreDeFila(M.actualizaciones.titulo, M.actualizaciones.modo.avisarEtiqueta),
					`Acerca de: Versión ${version}`
				]
			}
		]);
	});

	it('la fila de Música dice Activada, 15 % de fábrica, abre su pantalla y dice Desactivada apagada', async () => {
		await montar();

		const fila = page.getByRole('button', { name: 'Música: Activada, 15 %' });
		await expect.element(fila).toBeInTheDocument();
		await fila.click();
		expect(goto).toHaveBeenCalledWith('/ajustes/musica');

		for (const vista of vistas.splice(0)) await vista.unmount();
		AJUSTES.musica.activada.guardar(false);
		await montar();

		await expect
			.element(page.getByRole('button', { name: 'Música: Desactivada' }))
			.toBeInTheDocument();
	});

	it('sin Miga la fila dice No se muestra.', async () => {
		AJUSTES.miga.mostrar.guardar(false);
		await montar();

		await expect
			.element(
				page.getByRole('button', {
					name: M.ajustes.nombreDeFila(M.ajustes.miga.titulo, M.ajustes.miga.noSeMuestra)
				})
			)
			.toBeInTheDocument();
	});

	it('la fila de Actualizaciones muestra la preferencia elegida y lleva a su pantalla', async () => {
		AJUSTES.actualizaciones.modo.guardar('instalar');
		await montar();
		await page
			.getByRole('button', {
				name: M.ajustes.nombreDeFila(
					M.actualizaciones.titulo,
					M.actualizaciones.modo.instalarEtiqueta
				)
			})
			.click();
		expect(goto).toHaveBeenCalledWith('/ajustes/actualizaciones');
	});

	it('la fila de Actualizaciones anuncia la versión disponible arriba de Acerca de', async () => {
		vi.spyOn(actualizaciones, 'nueva', 'get').mockReturnValue({
			version: '0.9.0',
			novedades: [],
			url: '',
			sha256: '',
			tamano: 0
		});
		await montar();
		const filas = [
			...document.querySelectorAll('section[aria-labelledby="grupo-informacion"] ul li button')
		].map((boton) => boton.getAttribute('aria-label'));

		expect(filas).toEqual([
			M.ajustes.nombreDeFila(M.actualizaciones.titulo, M.actualizaciones.disponible('0.9.0')),
			`Acerca de: Versión ${version}`
		]);
	});

	it('la fila Acerca de lleva a /ajustes/acerca', async () => {
		await montar();
		await page.getByRole('button', { name: `Acerca de: Versión ${version}` }).click();
		expect(goto).toHaveBeenCalledWith('/ajustes/acerca');
	});

	it('la fila de trabajo dice Sin usar y lleva a su pantalla', async () => {
		await montar();
		const fila = page.getByRole('button', {
			name: M.ajustes.nombreDeFila(M.ajustes.trabajoTitulo, M.ajustes.sinTrabajo)
		});
		await expect.element(fila).toBeInTheDocument();
		await fila.click();
		expect(goto).toHaveBeenCalledWith('/ajustes/trabajo');
	});

	it('la fila de trabajo muestra cuánto cuesta una hora cuando hay datos', async () => {
		await db.open();
		await guardarAjustes(db, {
			trabajo: { porHoraCentavos: 6000, gastosDelMesCentavos: 60000, horasDelMes: 60 }
		});
		await montar();

		await expect
			.element(
				page.getByRole('button', {
					name: M.ajustes.nombreDeFila(M.ajustes.trabajoTitulo, 'Una hora cuesta $70.00')
				})
			)
			.toBeInTheDocument();
	});

	it('la fila de Medidas muestra la opción elegida, abre su pantalla y recupera el foco al volver', async () => {
		await db.open();
		await guardarAjustes(db, { medidas: { ...MEDIDAS_DE_FABRICA, uso: 'tazas' } });
		prepararLlegada('/ajustes/medidas');
		const main = document.createElement('main');
		document.body.append(main);
		vistas.push(render(Pagina, { target: main }));

		const fila = page.getByRole('button', {
			name: M.ajustes.nombreDeFila(M.medidas.titulo, 'Tazas')
		});
		await expect.element(fila).toBeInTheDocument();
		expect(fila.element().getAttribute('data-abre')).toBe('/ajustes/medidas');
		expect(enfocarLlegada()).toBe(true);
		expect(document.activeElement).toBe(fila.element());
		await fila.click();
		expect(goto).toHaveBeenCalledWith('/ajustes/medidas');
	});

	it('la fila de Medidas dice Gramos y tazas con la opción de las dos y Gramos con solo gramos', async () => {
		await montar();
		await expect
			.element(
				page.getByRole('button', {
					name: M.ajustes.nombreDeFila(M.medidas.titulo, 'Gramos y tazas')
				})
			)
			.toBeInTheDocument();
		for (const vista of vistas.splice(0)) await vista.unmount();

		await guardarAjustes(db, { medidas: { ...MEDIDAS_DE_FABRICA, uso: 'gramos' } });
		await montar();
		await expect
			.element(
				page.getByRole('button', { name: M.ajustes.nombreDeFila(M.medidas.titulo, 'Gramos') })
			)
			.toBeInTheDocument();
	});

	it('la primera fila muestra el nombre del negocio y lleva a su pantalla', async () => {
		await db.open();
		await guardarAjustes(db, {
			negocio: { nombre: 'Dulces Abril', comoPagar: '', pais: null, otrosPaises: false }
		});
		await montar();

		const fila = page.getByRole('button', {
			name: M.ajustes.nombreDeFila(M.ajustes.negocioTitulo, 'Dulces Abril')
		});
		await expect.element(fila).toBeInTheDocument();
		const filas = [
			...document.querySelectorAll('section[aria-labelledby="grupo-precios"] ul li button')
		].map((boton) => boton.getAttribute('aria-label'));
		expect(filas[0]).toBe(fila.element().getAttribute('aria-label'));
		await fila.click();
		expect(goto).toHaveBeenCalledWith('/ajustes/negocio');
	});
});
