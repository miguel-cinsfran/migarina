import { describe, expect, it } from 'vitest';
import {
	PAISES,
	enlaceDeLlamada,
	enlaceDeWhatsApp,
	paisDeMoneda,
	numeroInternacional
} from './telefonos';

describe('PAISES y paisDeMoneda', () => {
	it('trae México y Paraguay con su prefijo, moneda y largo', () => {
		expect(PAISES.MX).toMatchObject({
			codigo: 'MX',
			nombre: 'México',
			prefijo: '52',
			moneda: 'MXN',
			digitos: 10
		});
		expect(PAISES.PY).toMatchObject({
			codigo: 'PY',
			nombre: 'Paraguay',
			prefijo: '595',
			moneda: 'PYG',
			digitos: 9
		});
	});

	it('devuelve el país de la moneda y México si la moneda no está', () => {
		expect(paisDeMoneda('MXN')).toBe('MX');
		expect(paisDeMoneda('PYG')).toBe('PY');
		expect(paisDeMoneda('USD')).toBe('MX');
	});
});

describe('numeroInternacional', () => {
	it('en México compone el prefijo, acepta el que ya lo trae y rechaza uno corto', () => {
		expect(numeroInternacional('55 0000 0001', 'MX')).toBe('525500000001');
		expect(numeroInternacional('+52 55 0000 0001', 'MX')).toBe('525500000001');
		expect(numeroInternacional('0052-55.0000(0001)', 'MX')).toBe('525500000001');
		expect(numeroInternacional('525500000001', 'MX')).toBe('525500000001');
		expect(numeroInternacional('0000 0001', 'MX')).toBeNull();
	});

	it('en Paraguay quita el cero inicial y deja igual el número con prefijo', () => {
		expect(numeroInternacional('0900 000 001', 'PY')).toBe('595900000001');
		expect(numeroInternacional('900000001', 'PY')).toBe('595900000001');
		expect(numeroInternacional('595900000001', 'PY')).toBe('595900000001');
	});

	it('rechaza letras, demasiado corto y demasiado largo', () => {
		expect(numeroInternacional('casa de Ana', 'MX')).toBeNull();
		expect(numeroInternacional('911', 'MX')).toBeNull();
		expect(numeroInternacional('+1234567890123456', 'MX')).toBeNull();
	});
});

describe('enlaces de contacto', () => {
	it('con letras no da ningún enlace y con 911 da solo el de llamar', () => {
		expect(enlaceDeLlamada('casa de Ana', 'MX')).toBeNull();
		expect(enlaceDeWhatsApp('casa de Ana', 'MX', 'Hola')).toBeNull();
		expect(enlaceDeLlamada('911', 'MX')).toBe('tel:911');
		expect(enlaceDeWhatsApp('911', 'MX', 'Hola')).toBeNull();
		expect(enlaceDeLlamada('', 'MX')).toBeNull();
		expect(enlaceDeWhatsApp('', 'MX')).toBeNull();
	});

	it('usa el prefijo internacional en los dos enlaces', () => {
		expect(enlaceDeLlamada('55 0000 0001', 'MX')).toBe('tel:+525500000001');
		expect(enlaceDeWhatsApp('0900 000 001', 'PY')).toBe('https://wa.me/595900000001');
	});

	it('lleva el texto entero al decodificar el enlace de WhatsApp', () => {
		const texto = 'Pedido de María José\n¿Cómo pagas? Sí & No, 50%.\nGracias';
		const enlace = enlaceDeWhatsApp('55 0000 0001', 'MX', texto)!;
		const parametro = enlace.split('?text=')[1];
		expect(enlace.startsWith('https://wa.me/525500000001?text=')).toBe(true);
		expect(decodeURIComponent(parametro)).toBe(texto);
	});
});
