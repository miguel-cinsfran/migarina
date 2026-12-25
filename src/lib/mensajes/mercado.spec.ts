import { describe, expect, it } from 'vitest';
import type { NecesidadesDeCompra } from '$lib/dominio/mercado';
import { interpretarCantidad } from '$lib/dominio/entrada';
import type { Moneda } from '$lib/dominio/tipos';
import { M } from './ui';

const moneda: Moneda = { codigo: 'MXN', decimales: 2, multiploRedondeoCentavos: 50 };

const resultado: NecesidadesDeCompra = {
	items: [
		{ ingredienteId: 'azucar', nombre: 'Azúcar', familia: 'peso', cantidad: 500, costoCc: 250000 },
		{ ingredienteId: 'harina', nombre: 'Harina', familia: 'peso', cantidad: 1250, costoCc: 375000 }
	],
	totalCc: 625000,
	faltantes: []
};

describe('textos de la lista del mercado', () => {
	it('arma el texto para compartir con un renglón por ingrediente', () => {
		expect(M.mercado.textoParaCompartir(resultado, moneda)).toBe(
			'Lista del mercado\nAzúcar: 500 gramos\nHarina: 1.25 kilos\nTotal estimado: $62.50'
		);
	});

	it('respeta el orden de la lista al compartir', () => {
		expect(M.mercado.textoParaCompartir({ items: [], totalCc: 0, faltantes: [] }, moneda)).toBe(
			'Lista del mercado\nTotal estimado: $0.00'
		);
	});

	it('lleva las mercancías de los pedidos al compartir y avisa cuando no hay productos', () => {
		expect(
			M.mercado.textoParaCompartir(resultado, moneda, [
				{ refId: 'tuppers', nombre: 'Tuppers', cantidad: 3 }
			])
		).toBe(
			'Lista del mercado\nAzúcar: 500 gramos\nHarina: 1.25 kilos\n' +
				'Total estimado: $62.50\nDe los pedidos, además: 3 Tuppers'
		);
		expect(M.mercado.sinPendientes).toBe('Los pedidos pendientes no llevan productos.');
	});

	it('anuncia las tandas de los pedidos pendientes con y antes de la última', () => {
		expect(M.mercado.tandasDePendientes([{ nombre: 'Pan', tandas: 3 }])).toBe(
			'Tandas de los pedidos pendientes: Pan, 3 tandas.'
		);
		expect(
			M.mercado.tandasDePendientes([
				{ nombre: 'Galletas', tandas: 1 },
				{ nombre: 'Pan', tandas: 3 }
			])
		).toBe('Tandas de los pedidos pendientes: Galletas, 1 tanda y Pan, 3 tandas.');
	});

	it('nombra las tandas con punto y media tanda', () => {
		expect(M.mercado.tandas(0.5)).toBe('media tanda');
		expect(M.mercado.tandas(1)).toBe('1 tanda');
		expect(M.mercado.tandas(2)).toBe('2 tandas');
		expect(M.mercado.tandas(1.5)).toBe('1.5 tandas');
	});

	it('anuncia la media tanda de los pedidos pendientes', () => {
		expect(M.mercado.tandasDePendientes([{ nombre: 'Pan', tandas: 0.5 }])).toBe(
			'Tandas de los pedidos pendientes: Pan, media tanda.'
		);
		expect(
			M.mercado.tandasDePendientes([
				{ nombre: 'Galletas', tandas: 1.5 },
				{ nombre: 'Pan', tandas: 0.5 }
			])
		).toBe('Tandas de los pedidos pendientes: Galletas, 1.5 tandas y Pan, media tanda.');
	});

	it('escribe las tandas con punto y se vuelven a leer igual', () => {
		expect(M.mercado.tandasParaCampo(0.5)).toBe('0.5');
		expect(M.mercado.tandasParaCampo(1.5)).toBe('1.5');
		expect(M.mercado.tandasParaCampo(2)).toBe('2');
		expect(interpretarCantidad(M.mercado.tandasParaCampo(0.5))).toBe(0.5);
		expect(interpretarCantidad(M.mercado.tandasParaCampo(1.5))).toBe(1.5);
	});

	it('dice cuántos renglones faltan en singular y plural, y cuándo ya está todo', () => {
		expect(M.mercado.progreso(1, 8)).toBe('Falta 1 de 8.');
		expect(M.mercado.progreso(3, 8)).toBe('Faltan 3 de 8.');
		expect(M.mercado.yaEstaTodo).toBe('Ya está todo.');
	});

	it('nombra lo que alcanza con lo que hay en casa con la conjunción en español', () => {
		expect(M.mercado.alcanzaConLoQueHay(['Harina'])).toBe('Alcanza con lo que hay: Harina.');
		expect(M.mercado.alcanzaConLoQueHay(['Harina', 'Higos'])).toBe(
			'Alcanza con lo que hay: Harina e Higos.'
		);
		expect(M.mercado.alcanzaConLoQueHay(['Harina', 'Azúcar', 'Sal'])).toBe(
			'Alcanza con lo que hay: Harina, Azúcar y Sal.'
		);
	});

	it('nombra la fila de lo que ya hay con su valor', () => {
		expect(M.mercado.loQueYaHay).toBe('Lo que ya hay');
		expect(M.mercado.valorLoQueYaHay(0)).toBe('Nada');
		expect(M.mercado.valorLoQueYaHay(2)).toBe('2 ingredientes');
	});

	it('escribe los textos de cambiar tandas y empezar otra lista', () => {
		expect(M.mercado.botonCambiarTandas).toBe('Cambiar las tandas');
		expect(M.mercado.botonEmpezarOtra).toBe('Empezar otra lista');
		expect(M.mercado.preguntaOtraLista).toBe(
			'¿Empezar otra lista? Se borra lo marcado y lo que ya hay.'
		);
		expect(M.mercado.botonSiEmpezar).toBe('Empezar otra');
	});

	it('escribe los textos de la pantalla de lo que ya hay en casa', () => {
		expect(M.mercado.tituloEnCasa).toBe('Lo que ya hay');
		expect(M.mercado.etiquetaEnCasa('Harina', 'peso')).toBe('Harina, en gramos');
		expect(M.mercado.etiquetaEnCasa('Leche', 'volumen')).toBe('Leche, en mililitros');
		expect(M.mercado.etiquetaEnCasa('Huevo', 'conteo')).toBe('Huevo, en unidades');
		expect(M.mercado.ayudaHacenFalta('1.5 kilos')).toBe('Hacen falta 1.5 kilos.');
		expect(M.mercado.botonGuardar).toBe('Guardar');
		expect(M.mercado.avisoListaActualizada).toBe('Lista actualizada.');
		expect(M.mercado.sinListaEmpezada).toBe('No hay una lista empezada.');
		expect(M.mercado.sinIngredientesEnCasa).toBe('La lista no lleva ingredientes.');
		expect(M.mercado.errorCantidadValida).toBe('Escribe una cantidad válida');
	});
});
