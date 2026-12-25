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
	it('duerme de noche, está despierta de día y el primer toque puede hablar', () => {
		expect(vidaInicial(noche).dormida).toBe(true);
		expect(vidaInicial(mediodia).dormida).toBe(false);
		expect(vidaInicial(mediodia)).toEqual({
			toques: [],
			dormida: false,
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
	it('da el estado de la sección o la descripción, con el aviso delante si duerme', () => {
		expect(textoDeMiga(vidaInicial(mediodia), escena)).toBe(escena.estado);
		expect(textoDeMiga({ ...vidaInicial(mediodia), dormida: true }, escena)).toBe(
			`${M.miga.dormida} ${escena.estado}`
		);
		const sinEstado = { ...escena, estado: null };
		expect(textoDeMiga(vidaInicial(mediodia), sinEstado)).toBe(M.miga.descripcion);
	});
});

describe('toques en Miga', () => {
	it('el primer toque nunca es mudo con azar 0 y tras uno mudo el siguiente habla', () => {
		const azar = () => 0;
		const primero = alTocar(vidaInicial(mediodia), escena, mediodia, true, true, azar);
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
		let vida = vidaInicial(mediodia);
		const azar = () => 0;
		for (let i = 0; i < 200; i++) {
			const reaccion = alTocar(vida, escena, mediodia + i * 3000, false, true, azar);
			expect(reaccion.anuncio).not.toBeNull();
			expect(reaccion.anuncio?.startsWith('Miga')).toBe(true);
			vida = reaccion.vida;
		}
	});

	it('veintinueve toques de gesto dan veintinueve gestos distintos', () => {
		let vida = vidaInicial(mediodia);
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
		let vida = vidaInicial(mediodia);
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
			...vidaInicial(mediodia),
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
		const primero = alTocar(vidaInicial(noche), escena, noche + 1000, true, true, azar);
		expect(primero.vida.dormida).toBe(true);
		expect(primero.vida.tocadaDormida).toBe(true);
		expect(textoDeMiga(primero.vida, escena)).toBe(`${M.miga.dormida} ${escena.estado}`);
		expect(primero.gesto).toBe('dormitar');
		expect(primero.sonido).toBe('dormida');
		expect(primero.anuncio).toBe(M.miga.gestos.dormitar[0]);
		expect(primero.vida.toques).toEqual([noche + 1000]);

		const segundo = alTocar(primero.vida, escena, noche + 10 * 60 * 1000, true, true, azar);
		expect(segundo.vida.dormida).toBe(false);
		expect(segundo.vida.tocadaDormida).toBe(false);
		expect(textoDeMiga(segundo.vida, escena)).toBe(escena.estado);
		expect(segundo.gesto).toBe('despertar');
		expect(segundo.sonido).toBe('despierta');
		expect(segundo.anuncio).toBe(M.miga.gestos.despertar[0]);
	});

	it('el primer toque dormida cuenta para las cosquillas al despertar', () => {
		const azar = () => 0;
		const primero = alTocar(vidaInicial(noche), escena, noche + 1000, true, true, azar);
		const segundo = alTocar(primero.vida, escena, noche + 1500, true, true, azar);
		const tercero = alTocar(segundo.vida, escena, noche + 2000, true, true, azar);
		const cuarto = alTocar(tercero.vida, escena, noche + 2500, true, true, azar);
		expect(cuarto.gesto).toBe('revolcarse');
		expect(cuarto.sonido).toBe('cosquillas');
	});

	it('se revuelca en el cuarto toque rápido y no en cuatro toques espaciados', () => {
		let rapida = vidaInicial(mediodia);
		for (const delta of [0, 500, 1000]) {
			rapida = alTocar(rapida, escena, mediodia + delta, true, true, () => 0).vida;
		}
		const cosquillas = alTocar(rapida, escena, mediodia + 1500, true, true, () => 0);
		expect(cosquillas.gesto).toBe('revolcarse');
		expect(cosquillas.sonido).toBe('cosquillas');
		expect(cosquillas.anuncio).toBe(M.miga.gestos.revolcarse[0]);
		expect(cosquillas.vida.toques).toEqual([]);

		let espaciada = vidaInicial(mediodia);
		for (const delta of [0, 1000, 2000]) {
			espaciada = alTocar(espaciada, escena, mediodia + delta, true, true, () => 0).vida;
		}
		const cuarto = alTocar(espaciada, escena, mediodia + 3000, true, true, () => 0);
		expect(cuarto.gesto).not.toBe('revolcarse');
	});

	it('en 500 toques con semilla todo anuncio nombra a Miga y nunca hay dos mudos seguidos', () => {
		let vida = vidaInicial(mediodia);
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
		expect(alEntrar(vidaInicial(mediodia))).toBe('accesorio');
		expect(alEntrar(vidaInicial(noche))).toBeNull();
	});
});

describe('gestos de espera', () => {
	it('dormida hace dormitar una de cada tres esperas y anuncia solo esa', () => {
		const azar = () => 0;
		const primera = alEsperar(vidaInicial(noche), 'cuchara', true, azar);
		expect(primera.gesto).toBeNull();
		expect('sonido' in primera).toBe(false);
		expect(primera.anuncio).toBeNull();

		const segunda = alEsperar(primera.vida, 'cuchara', true, azar);
		expect(segunda.gesto).toBeNull();
		expect(segunda.anuncio).toBeNull();

		const tercera = alEsperar(segunda.vida, 'cuchara', true, azar);
		expect(tercera.gesto).toBe('dormitar');
		expect('sonido' in tercera).toBe(false);
		expect(tercera.anuncio).toBe(M.miga.gestos.dormitar[0]);
	});

	it('despierta dormitar suena dormida y ronronear sigue sonando ronroneo', () => {
		const azar = () => 0.9;
		const dormitar = alTocar(
			{ ...vidaInicial(mediodia), pendientes: ['dormitar'] },
			escena,
			mediodia,
			false,
			true,
			azar
		);
		expect(dormitar.gesto).toBe('dormitar');
		expect(dormitar.sonido).toBe('dormida');
		const ronronear = alTocar(
			{ ...vidaInicial(mediodia), pendientes: ['ronronear'] },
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
		let vida = vidaInicial(mediodia);
		for (let i = 0; i < 29; i++) {
			const reaccion = alEsperar(vida, 'cuchara', false, () => 0);
			expect(reaccion.gesto).not.toBe(vida.ultimoGesto);
			vida = reaccion.vida;
		}
	});

	it('anuncia cada gesto con su nombre y turna las formas al repetir', () => {
		let vida = vidaInicial(mediodia);
		const azar = () => 0;
		for (let i = 0; i < 29; i++) {
			const reaccion = alEsperar(vida, 'cuchara', true, azar);
			expect(reaccion.anuncio?.startsWith('Miga ')).toBe(true);
			vida = reaccion.vida;
		}
		const trigesima = alEsperar(vida, 'cuchara', true, azar);
		expect(trigesima.gesto).toBe('estirarse');
		expect(trigesima.anuncio).toBe(M.miga.gestos.estirarse[1]);
	});

	it('anuncia el accesorio con sus formas y no anuncia si el ajuste está apagado', () => {
		const vida: VidaMiga = { ...vidaInicial(mediodia), pendientes: ['accesorio'] };
		const primera = alEsperar(vida, 'cuchara', true, () => 0);
		expect(primera.anuncio).toBe(M.miga.accesorio.cuchara[0]);
		const segunda = alEsperar(primera.vida, 'cuchara', false, () => 0);
		expect(segunda.anuncio).toBeNull();
	});
});

describe('pureza de las funciones de Miga', () => {
	it('no modifica la vida que recibe', () => {
		const despierto = congelar(vidaInicial(mediodia));
		expect(() => {
			textoDeMiga(despierto, escena);
			alEntrar(despierto);
			alTocar(despierto, escena, mediodia, true, true, () => 0);
			alEsperar(despierto, 'cuchara', true, () => 0);
		}).not.toThrow();
		expect(despierto.toques).toEqual([]);
		expect(despierto.formas).toEqual({});

		const dormido = congelar({
			...vidaInicial(noche),
			ultimoGesto: 'saltar',
			pendientes: ['lamerse'],
			esperasDormida: 2
		});
		expect(() => {
			textoDeMiga(dormido, escena);
			alEntrar(dormido);
			alTocar(dormido, escena, noche, true, true, () => 0);
			alEsperar(dormido, 'cuchara', true, () => 0);
		}).not.toThrow();
		expect(dormido.dormida).toBe(true);
		expect(dormido.esperasDormida).toBe(2);

		const conCosquillas = congelar({
			...vidaInicial(mediodia),
			toques: [mediodia, mediodia + 500, mediodia + 1000]
		});
		expect(() =>
			alTocar(conCosquillas, escena, mediodia + 1500, true, true, () => 0)
		).not.toThrow();
		expect(conCosquillas.toques.length).toBe(3);
	});
});
