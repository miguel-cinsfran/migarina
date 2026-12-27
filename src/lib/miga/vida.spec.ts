import { describe, expect, it } from 'vitest';
import { GESTOS_DE_ESPERA } from '$lib/dominio/miga';
import { M } from '$lib/mensajes/ui';
import { escenaDeRecetas } from './escena';
import { alEntrar, alEsperar, alTocar, textoDeMiga, vidaInicial, type VidaMiga } from './vida';

const hora = (h: number): number => new Date(2026, 11, 23, h, 0).getTime();
const escena = escenaDeRecetas({ cantidad: 2, sinIngredientes: 1 });
const mediodia = hora(12);
const noche = hora(23);

function congelar(vida: VidaMiga): VidaMiga {
	Object.freeze(vida.toques);
	Object.freeze(vida.pendientes);
	Object.freeze(vida.pendientesFrases);
	Object.freeze(vida.formas);
	return Object.freeze(vida);
}

function secuencia(...valores: number[]): () => number {
	let indice = 0;
	return () => valores[Math.min(indice++, valores.length - 1)] ?? 0;
}

function conSemilla(semilla: number): () => number {
	let estado = semilla;
	return () => {
		estado = (estado * 1103515245 + 12345) & 0x7fffffff;
		return estado / 0x80000000;
	};
}

describe('estado inicial de Miga', () => {
	it('arranca con el sueño indicado y el primer toque puede hablar', () => {
		expect(vidaInicial('dormida').sueno).toBe('dormida');
		expect(vidaInicial('despierta').sueno).toBe('despierta');
		expect(vidaInicial('despierta')).toEqual({
			toques: [],
			sueno: 'despierta',
			tocadaDormida: false,
			ultimoGesto: null,
			pendientes: [],
			esperasDormida: 0,
			ultimoFueMudo: true,
			pendientesFrases: [],
			ultimaFrase: null,
			formas: {}
		});
	});
});

describe('texto fijo del botón', () => {
	it('da el estado de la sección o la descripción, con el aviso delante solo si duerme del todo', () => {
		expect(textoDeMiga(vidaInicial('despierta'), escena)).toBe(escena.estado);
		expect(textoDeMiga(vidaInicial('dormida'), escena)).toBe(`${M.miga.dormida} ${escena.estado}`);
		expect(textoDeMiga(vidaInicial('adormilada'), escena)).toBe(escena.estado);
		expect(textoDeMiga(vidaInicial('acostada'), escena)).toBe(escena.estado);
		const sinEstado = { ...escena, estado: null };
		expect(textoDeMiga(vidaInicial('despierta'), sinEstado)).toBe(M.miga.descripcion);
	});
});

describe('toques en Miga', () => {
	it('el primer toque nunca es mudo con azar 0 y tras uno mudo el siguiente habla', () => {
		const azar = () => 0;
		const primero = alTocar(vidaInicial('despierta'), escena, mediodia, true, true, azar);
		expect(primero.anuncio).toBe(escena.frases[0].texto);
		expect(primero.gesto).toBe(escena.frases[0].gesto);
		expect(primero.vida.ultimoFueMudo).toBe(false);

		const mudo = alTocar(primero.vida, escena, mediodia + 3000, true, true, azar);
		expect(mudo.gesto).toBe('maullar');
		expect(mudo.sonido).toBe('maullido');
		expect(mudo.anuncio).toBeNull();
		expect(mudo.vida.ultimoFueMudo).toBe(true);

		const tercero = alTocar(mudo.vida, escena, mediodia + 6000, true, true, azar);
		expect(tercero.anuncio).toBe(escena.frases[1].texto);
		expect(tercero.vida.ultimoFueMudo).toBe(false);
	});

	it('sin poder sonar no hay mudos en 200 toques con azar 0', () => {
		let vida = vidaInicial('despierta');
		const azar = () => 0;
		for (let i = 0; i < 200; i++) {
			const reaccion = alTocar(vida, escena, mediodia + i * 3000, false, true, azar);
			expect(reaccion.anuncio).not.toBeNull();
			expect(reaccion.anuncio?.startsWith('Miga')).toBe(true);
			vida = reaccion.vida;
		}
	});

	it('veintinueve toques de gesto dan veintinueve gestos distintos', () => {
		let vida = vidaInicial('despierta');
		const azar = () => 0.9;
		const gestos = [];
		for (let i = 0; i < 29; i++) {
			const reaccion = alTocar(vida, escena, mediodia + i * 3000, true, true, azar);
			expect(reaccion.anuncio?.startsWith('Miga ')).toBe(true);
			expect(reaccion.gesto).not.toBeNull();
			gestos.push(reaccion.gesto);
			vida = reaccion.vida;
		}
		expect(new Set(gestos).size).toBe(29);
		expect(gestos).toEqual(expect.arrayContaining([...GESTOS_DE_ESPERA]));
	});

	it('quieta solo dice frases de la escena y no hace gestos', () => {
		let vida = vidaInicial('despierta');
		const textos = escena.frases.map((frase) => frase.texto);
		const vistos: string[] = [];
		for (let i = 0; i < 5; i++) {
			const reaccion = alTocar(vida, escena, mediodia + i * 3000, false, false, () => 0);
			expect(reaccion.gesto).toBeNull();
			expect(textos).toContain(reaccion.anuncio);
			vistos.push(reaccion.anuncio!);
			vida = reaccion.vida;
		}
		expect(new Set(vistos).size).toBe(5);
	});

	it('las formas de un gesto se turnan y la primera se elige al azar', () => {
		const vida: VidaMiga = {
			...vidaInicial('despierta'),
			pendientes: ['estirarse', 'lamerse'],
			ultimoGesto: 'lamerse'
		};
		const primero = alTocar(vida, escena, mediodia, false, true, secuencia(0.9, 0, 0.7));
		expect(primero.gesto).toBe('estirarse');
		expect(primero.anuncio).toBe(M.miga.gestos.estirarse[2]);

		const segundo = alTocar(
			{ ...primero.vida, pendientes: ['estirarse'] },
			escena,
			mediodia + 3000,
			false,
			true,
			secuencia(0.9, 0)
		);
		expect(segundo.anuncio).toBe(M.miga.gestos.estirarse[0]);
	});

	it('dormida no despierta al primer toque y despierta al segundo pase el tiempo que pase', () => {
		const azar = () => 0;
		const primero = alTocar(vidaInicial('dormida'), escena, noche + 1000, true, true, azar);
		expect(primero.vida.sueno).toBe('dormida');
		expect(primero.vida.tocadaDormida).toBe(true);
		expect(primero.urgente).toBe(false);
		expect(textoDeMiga(primero.vida, escena)).toBe(`${M.miga.dormida} ${escena.estado}`);
		expect(primero.gesto).toBe('dormitar');
		expect(primero.sonido).toBe('dormida');
		expect(primero.anuncio).toBe(M.miga.gestos.dormitar[0]);
		expect(primero.vida.toques).toEqual([noche + 1000]);

		const segundo = alTocar(primero.vida, escena, noche + 10 * 60 * 1000, true, true, azar);
		expect(segundo.vida.sueno).toBe('despierta');
		expect(segundo.vida.tocadaDormida).toBe(false);
		expect(segundo.urgente).toBe(false);
		expect(textoDeMiga(segundo.vida, escena)).toBe(escena.estado);
		expect(segundo.gesto).toBe('despertar');
		expect(segundo.sonido).toBe('despierta');
		expect(segundo.anuncio).toBe(M.miga.gestos.despertar[0]);
	});

	it('el primer toque dormida cuenta para las cosquillas al despertar', () => {
		const azar = () => 0;
		const primero = alTocar(vidaInicial('dormida'), escena, noche + 1000, true, true, azar);
		const segundo = alTocar(primero.vida, escena, noche + 1500, true, true, azar);
		const tercero = alTocar(segundo.vida, escena, noche + 2000, true, true, azar);
		const cuarto = alTocar(tercero.vida, escena, noche + 2500, true, true, azar);
		expect(cuarto.gesto).toBe('revolcarse');
		expect(cuarto.sonido).toBe('cosquillas');
	});

	it('se revuelca en el cuarto toque rápido y no en cuatro toques espaciados', () => {
		let rapida = vidaInicial('despierta');
		for (const delta of [0, 500, 1000]) {
			rapida = alTocar(rapida, escena, mediodia + delta, true, true, () => 0).vida;
		}
		const cosquillas = alTocar(rapida, escena, mediodia + 1500, true, true, () => 0);
		expect(cosquillas.gesto).toBe('revolcarse');
		expect(cosquillas.sonido).toBe('cosquillas');
		expect(cosquillas.anuncio).toBe(M.miga.gestos.revolcarse[0]);
		expect(cosquillas.vida.toques).toEqual([]);

		let espaciada = vidaInicial('despierta');
		for (const delta of [0, 1000, 2000]) {
			espaciada = alTocar(espaciada, escena, mediodia + delta, true, true, () => 0).vida;
		}
		const cuarto = alTocar(espaciada, escena, mediodia + 3000, true, true, () => 0);
		expect(cuarto.gesto).not.toBe('revolcarse');
	});

	it('en 500 toques con semilla todo anuncio nombra a Miga y nunca hay dos mudos seguidos', () => {
		let vida = vidaInicial('despierta');
		const azar = conSemilla(20261223);
		let anteriorMudo = false;
		let mudos = 0;
		for (let i = 0; i < 500; i++) {
			const reaccion = alTocar(vida, escena, mediodia + i * 3000, true, true, azar);
			if (reaccion.anuncio === null) {
				mudos++;
				expect(anteriorMudo).toBe(false);
			} else {
				expect(reaccion.anuncio.startsWith('Miga')).toBe(true);
			}
			anteriorMudo = reaccion.anuncio === null;
			vida = reaccion.vida;
		}
		expect(mudos).toBeGreaterThan(0);
	});

	it('al entrar hace el gesto del accesorio solo si está despierta', () => {
		expect(alEntrar(vidaInicial('despierta'))).toBe('accesorio');
		expect(alEntrar(vidaInicial('dormida'))).toBeNull();
		expect(alEntrar(vidaInicial('adormilada'))).toBeNull();
		expect(alEntrar(vidaInicial('acostada'))).toBeNull();
	});

	it('acostada despierta al tocarla como el segundo toque de dormida', () => {
		const reaccion = alTocar(
			{ ...vidaInicial('acostada'), esperasDormida: 2, tocadaDormida: true },
			escena,
			noche,
			true,
			true,
			() => 0
		);
		expect(reaccion.vida.sueno).toBe('despierta');
		expect(reaccion.vida.tocadaDormida).toBe(false);
		expect(reaccion.vida.esperasDormida).toBe(0);
		expect(reaccion.urgente).toBe(false);
		expect(reaccion.gesto).toBe('despertar');
		expect(reaccion.sonido).toBe('despierta');
		expect(reaccion.anuncio).toBe(M.miga.gestos.despertar[0]);
		expect(textoDeMiga(reaccion.vida, escena)).toBe(escena.estado);
	});

	it('adormilada despierta al tocarla y sigue por las ramas normales', () => {
		const reaccion = alTocar(
			vidaInicial('adormilada'),
			escena,
			noche,
			false,
			true,
			() => 0
		);
		expect(reaccion.vida.sueno).toBe('despierta');
		expect(reaccion.gesto).toBe(escena.frases[0].gesto);
		expect(reaccion.anuncio).toBe(escena.frases[0].texto);
		expect(reaccion.urgente).toBe(false);
	});
});

describe('gestos de espera', () => {
	it('dormida hace dormitar una de cada tres esperas y anuncia solo esa', () => {
		const azar = () => 0;
		const primera = alEsperar(vidaInicial('dormida'), 'cuchara', true, true, azar);
		expect(primera.gesto).toBeNull();
		expect('sonido' in primera).toBe(false);
		expect(primera.anuncio).toBeNull();
		expect(primera.urgente).toBe(false);

		const segunda = alEsperar(primera.vida, 'cuchara', true, true, azar);
		expect(segunda.gesto).toBeNull();
		expect(segunda.anuncio).toBeNull();

		const tercera = alEsperar(segunda.vida, 'cuchara', true, true, azar);
		expect(tercera.gesto).toBe('dormitar');
		expect('sonido' in tercera).toBe(false);
		expect(tercera.anuncio).toBe(M.miga.gestos.dormitar[0]);
		expect(tercera.urgente).toBe(false);
	});

	it('despierta dormitar suena dormida y ronronear sigue sonando ronroneo', () => {
		const azar = () => 0.9;
		const dormitar = alTocar(
			{ ...vidaInicial('despierta'), pendientes: ['dormitar'] },
			escena,
			mediodia,
			false,
			true,
			azar
		);
		expect(dormitar.gesto).toBe('dormitar');
		expect(dormitar.sonido).toBe('dormida');
		const ronronear = alTocar(
			{ ...vidaInicial('despierta'), pendientes: ['ronronear'] },
			escena,
			mediodia,
			false,
			true,
			azar
		);
		expect(ronronear.gesto).toBe('ronronear');
		expect(ronronear.sonido).toBe('ronroneo');
	});

	it('no repite el gesto anterior en veintinueve esperas seguidas', () => {
		let vida = vidaInicial('despierta');
		for (let i = 0; i < 29; i++) {
			const reaccion = alEsperar(vida, 'cuchara', false, false, () => 0);
			expect(reaccion.gesto).not.toBe(vida.ultimoGesto);
			vida = reaccion.vida;
		}
	});

	it('anuncia cada gesto con su nombre y turna las formas al repetir', () => {
		let vida = vidaInicial('despierta');
		const azar = () => 0;
		for (let i = 0; i < 29; i++) {
			const reaccion = alEsperar(vida, 'cuchara', true, false, azar);
			expect(reaccion.anuncio?.startsWith('Miga ')).toBe(true);
			vida = reaccion.vida;
		}
		const trigesima = alEsperar(vida, 'cuchara', true, false, azar);
		expect(trigesima.gesto).toBe('estirarse');
		expect(trigesima.anuncio).toBe(M.miga.gestos.estirarse[1]);
	});

	it('anuncia el accesorio con sus formas y no anuncia si el ajuste está apagado', () => {
		const vida: VidaMiga = { ...vidaInicial('despierta'), pendientes: ['accesorio'] };
		const primera = alEsperar(vida, 'cuchara', true, false, () => 0);
		expect(primera.anuncio).toBe(M.miga.accesorio.cuchara[0]);
		const segunda = alEsperar(primera.vida, 'cuchara', false, false, () => 0);
		expect(segunda.anuncio).toBeNull();
	});
});

describe('camino hacia el sueño', () => {
	it('de noche se adormece, se acuesta y se duerme en tres esperas urgentes seguidas', () => {
		let vida = vidaInicial('despierta');
		const reacciones = [];
		for (let i = 0; i < 3; i++) {
			reacciones.push(alEsperar(vida, 'cuchara', true, true, () => 0));
			vida = reacciones[i].vida;
		}
		expect(reacciones.map((reaccion) => reaccion.urgente)).toEqual([true, true, true]);

		expect(reacciones[0].gesto).toBe('adormecerse');
		expect(reacciones[0].vida.sueno).toBe('adormilada');
		expect(reacciones[0].anuncio).toBe(M.miga.gestos.adormecerse[0]);

		expect(reacciones[1].gesto).toBe('acostarse');
		expect(reacciones[1].vida.sueno).toBe('acostada');
		expect(reacciones[1].anuncio).toBe(M.miga.gestos.acostarse[0]);

		expect(reacciones[2].gesto).toBe('dormirse');
		expect(reacciones[2].vida.sueno).toBe('dormida');
		expect(reacciones[2].vida.esperasDormida).toBe(0);
		expect(reacciones[2].vida.tocadaDormida).toBe(false);
		expect(reacciones[2].anuncio).toBe(M.miga.gestos.dormirse[0]);
	});

	it('de día despierta espera como hoy sin aviso urgente', () => {
		const reaccion = alEsperar(vidaInicial('despierta'), 'cuchara', true, false, () => 0);
		expect(reaccion.urgente).toBe(false);
		expect(reaccion.vida.sueno).toBe('despierta');
		expect(reaccion.gesto).not.toBeNull();
		expect(reaccion.anuncio).not.toBeNull();
	});

	it.each(['adormilada', 'acostada', 'dormida'] as const)(
		'al amanecer, %s despierta sola con su gesto y su texto no urgente',
		(sueno) => {
			const reaccion = alEsperar(
				{ ...vidaInicial(sueno), esperasDormida: 2, tocadaDormida: true },
				'cuchara',
				true,
				false,
				() => 0
			);
			expect(reaccion.vida.sueno).toBe('despierta');
			expect(reaccion.vida.esperasDormida).toBe(0);
			expect(reaccion.vida.tocadaDormida).toBe(false);
			expect(reaccion.gesto).toBe('despertar');
			expect(reaccion.urgente).toBe(false);
			expect(reaccion.anuncio).toBe(M.miga.gestos.despertar[0]);
		}
	);

	it('los pasos hacia el sueño y el despertar no anuncian si el ajuste está apagado', () => {
		const adormecerse = alEsperar(vidaInicial('despierta'), 'cuchara', false, true, () => 0);
		expect(adormecerse.urgente).toBe(true);
		expect(adormecerse.anuncio).toBeNull();

		const acostarse = alEsperar(vidaInicial('adormilada'), 'cuchara', false, true, () => 0);
		expect(acostarse.urgente).toBe(true);
		expect(acostarse.anuncio).toBeNull();

		const dormirse = alEsperar(vidaInicial('acostada'), 'cuchara', false, true, () => 0);
		expect(dormirse.urgente).toBe(true);
		expect(dormirse.anuncio).toBeNull();

		const despertar = alEsperar(vidaInicial('dormida'), 'cuchara', false, false, () => 0);
		expect(despertar.anuncio).toBeNull();
		expect(despertar.urgente).toBe(false);
	});
});

describe('pureza de las funciones de Miga', () => {
	it('no modifica la vida que recibe', () => {
		const despierto = congelar(vidaInicial('despierta'));
		expect(() => {
			textoDeMiga(despierto, escena);
			alEntrar(despierto);
			alTocar(despierto, escena, mediodia, true, true, () => 0);
			alEsperar(despierto, 'cuchara', true, false, () => 0);
		}).not.toThrow();
		expect(despierto.toques).toEqual([]);
		expect(despierto.formas).toEqual({});

		const dormido = congelar({
			...vidaInicial('dormida'),
			ultimoGesto: 'saltar',
			pendientes: ['lamerse'],
			esperasDormida: 2
		});
		expect(() => {
			textoDeMiga(dormido, escena);
			alEntrar(dormido);
			alTocar(dormido, escena, noche, true, true, () => 0);
			alEsperar(dormido, 'cuchara', true, true, () => 0);
		}).not.toThrow();
		expect(dormido.sueno).toBe('dormida');
		expect(dormido.esperasDormida).toBe(2);

		const conCosquillas = congelar({
			...vidaInicial('despierta'),
			toques: [mediodia, mediodia + 500, mediodia + 1000]
		});
		expect(() =>
			alTocar(conCosquillas, escena, mediodia + 1500, true, true, () => 0)
		).not.toThrow();
		expect(conCosquillas.toques.length).toBe(3);
	});
});
