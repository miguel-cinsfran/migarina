<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { huboAvisoReciente } from '$lib/a11y/avisar.svelte';
	import { anunciarAssertive, anunciarPolite } from '$lib/a11y/live-region';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import {
		ENTRADA_MS,
		PASO_DEL_SUENO_MS,
		duracionDeGesto,
		esDeNoche,
		esperaHastaElProximo,
		type GestoMiga
	} from '$lib/dominio/miga';
	import { M } from '$lib/mensajes/ui';
	import { saludoDesde } from '$lib/miga/saludo.svelte';
	import { recordarSueno, suenoAlEntrar } from '$lib/miga/sueno';
	import { AJUSTES } from '$lib/preferencias/ajustes';
	import { type Evento } from '$lib/sonido/eventos';
	import { sonido } from '$lib/sonido/sonido';
	import {
		alEntrar,
		alEsperar,
		alTocar,
		textoDeMiga,
		vidaInicial,
		type SonidoDeMiga,
		type VidaMiga
	} from '$lib/miga/vida';
	import type { EscenaMiga } from '$lib/miga/escena';
	import Gata from './Gata.svelte';

	let { escena }: { escena: EscenaMiga } = $props();

	let vida = $state(vidaInicial(suenoAlEntrar(Date.now())));
	let gesto = $state<GestoMiga | null>(null);
	let textoGlobo = $state<string | null>(null);
	let aLaVista = $state(true);
	let nodo: HTMLDivElement;

	let marco: number | undefined;
	let temporizadorGesto: ReturnType<typeof setTimeout> | undefined;
	let temporizadorEntrada: ReturnType<typeof setTimeout> | undefined;
	let temporizadorEspera: ReturnType<typeof setTimeout> | undefined;
	let temporizadorGlobo: ReturnType<typeof setTimeout> | undefined;
	let observador: IntersectionObserver | undefined;
	let saludoAtendido: number | null = null;

	function puedeSonar(): boolean {
		return AJUSTES.miga.sonidos.leer() && AJUSTES.miga.volumen.leer() > 0;
	}

	function escribiendo(): boolean {
		const activo = document.activeElement;
		if (!(activo instanceof HTMLElement)) return false;
		const etiqueta = activo.tagName.toLowerCase();
		return (
			etiqueta === 'textarea' ||
			etiqueta === 'select' ||
			(etiqueta === 'input' && (activo as HTMLInputElement).type === 'text')
		);
	}

	function reproducir(sonidoDeMiga: SonidoDeMiga): void {
		const evento: Evento =
			sonidoDeMiga === 'toque'
				? 'mascota'
				: sonidoDeMiga === 'accesorio'
					? `miga-${escena.accesorio}`
					: `miga-${sonidoDeMiga}`;
		sonido.reproducir(evento);
	}

	function mostrarGlobo(texto: string): void {
		if (temporizadorGlobo !== undefined) clearTimeout(temporizadorGlobo);
		textoGlobo = texto;
		temporizadorGlobo = setTimeout(() => {
			textoGlobo = null;
			temporizadorGlobo = undefined;
		}, 6000);
	}

	function mostrarGesto(nuevo: GestoMiga): void {
		gesto = null;
		if (marco !== undefined) cancelAnimationFrame(marco);
		if (temporizadorGesto !== undefined) clearTimeout(temporizadorGesto);
		marco = requestAnimationFrame(() => {
			marco = undefined;
			gesto = nuevo;
			temporizadorGesto = setTimeout(() => {
				gesto = null;
				temporizadorGesto = undefined;
			}, duracionDeGesto(nuevo));
		});
	}

	function cambiarVida(nueva: VidaMiga): void {
		vida = nueva;
		recordarSueno(nueva.sueno);
	}

	function programarEspera(): void {
		if (AJUSTES.miga.movimiento.leer() !== 'sola') return;
		const demora =
			esDeNoche(Date.now()) && vida.sueno !== 'dormida'
				? PASO_DEL_SUENO_MS
				: esperaHastaElProximo();
		temporizadorEspera = setTimeout(() => {
			temporizadorEspera = undefined;
			if (
				AJUSTES.miga.movimiento.leer() === 'sola' &&
				hayMovimiento() &&
				aLaVista &&
				!document.hidden &&
				!escribiendo() &&
				!huboAvisoReciente()
			) {
				const reaccion = alEsperar(
					vida,
					escena.accesorio,
					AJUSTES.miga.anunciarGestos.leer(),
					esDeNoche(Date.now())
				);
				cambiarVida(reaccion.vida);
				if (reaccion.gesto !== null) mostrarGesto(reaccion.gesto);
				if (reaccion.anuncio !== null) {
					if (reaccion.urgente) anunciarAssertive(reaccion.anuncio);
					else anunciarPolite(reaccion.anuncio);
					mostrarGlobo(reaccion.anuncio);
				}
			}
			programarEspera();
		}, demora);
	}

	function tocar(): void {
		const seMueve = AJUSTES.miga.movimiento.leer() !== 'quieta';
		const reaccion = alTocar(vida, escena, Date.now(), puedeSonar(), seMueve);
		cambiarVida(reaccion.vida);
		if (seMueve && reaccion.gesto !== null) mostrarGesto(reaccion.gesto);
		if (reaccion.sonido !== null) reproducir(reaccion.sonido);
		if (reaccion.anuncio !== null) {
			anunciarPolite(reaccion.anuncio);
			mostrarGlobo(reaccion.anuncio);
		} else {
			const indice = Math.min(
				Math.floor(Math.random() * M.miga.globo.length),
				M.miga.globo.length - 1
			);
			mostrarGlobo(M.miga.globo[indice]);
		}
		if (temporizadorEspera !== undefined) clearTimeout(temporizadorEspera);
		programarEspera();
	}

	onMount(() => {
		if (typeof IntersectionObserver !== 'undefined') {
			observador = new IntersectionObserver(
				(entradas) => {
					aLaVista = entradas[0]?.isIntersecting ?? false;
				},
				{ threshold: 0.5 }
			);
			observador.observe(nodo);
		}
		if (AJUSTES.miga.movimiento.leer() === 'sola') {
			temporizadorEntrada = setTimeout(() => {
				temporizadorEntrada = undefined;
				if (AJUSTES.miga.movimiento.leer() === 'sola' && hayMovimiento() && aLaVista) {
					const entrada = alEntrar(vida);
					if (entrada !== null) mostrarGesto(entrada);
				}
			}, ENTRADA_MS);
			programarEspera();
		}
	});

	$effect(() => {
		const desde = saludoDesde();
		if (desde === null || saludoAtendido === desde) return;
		if (Date.now() - desde >= 1200) return;
		if (!aLaVista) return;
		if (AJUSTES.miga.movimiento.leer() !== 'sola') return;
		if (!hayMovimiento()) return;
		saludoAtendido = desde;
		if (temporizadorEntrada !== undefined) {
			clearTimeout(temporizadorEntrada);
			temporizadorEntrada = undefined;
		}
		cambiarVida({ ...vida, sueno: 'despierta', tocadaDormida: false, esperasDormida: 0 });
		mostrarGesto('bienvenida');
		if (temporizadorEspera !== undefined) {
			clearTimeout(temporizadorEspera);
			temporizadorEspera = undefined;
		}
		programarEspera();
	});

	onDestroy(() => {
		if (marco !== undefined) cancelAnimationFrame(marco);
		if (temporizadorGesto !== undefined) clearTimeout(temporizadorGesto);
		if (temporizadorEntrada !== undefined) clearTimeout(temporizadorEntrada);
		if (temporizadorEspera !== undefined) clearTimeout(temporizadorEspera);
		if (temporizadorGlobo !== undefined) clearTimeout(temporizadorGlobo);
		observador?.disconnect();
	});
</script>

<div class="miga" bind:this={nodo}>
	<button type="button" aria-label={M.miga.boton(textoDeMiga(vida, escena))} onclick={tocar}>
		<Gata
			tamano="5.5rem"
			{gesto}
			accesorio={escena.accesorio}
			postura={vida.sueno}
			quieta={AJUSTES.miga.movimiento.leer() === 'quieta'}
		/>
		<span class="globo" aria-hidden="true">
			<span class="celda" class:oculto={textoGlobo !== null}>{textoDeMiga(vida, escena)}</span>
			{#if textoGlobo !== null}
				<span class="celda">{textoGlobo}</span>
			{/if}
		</span>
	</button>
</div>

<style>
	button {
		display: flex;
		flex-direction: row;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem;
		width: 100%;
		min-height: 44px;
		padding: 0.75rem 1rem;
		border: 1px solid var(--color-borde);
		border-radius: var(--radio-tarjeta);
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
		font: inherit;
		text-align: left;
	}

	.globo {
		display: grid;
		flex: 1 1 10rem;
		min-width: 0;
		overflow-wrap: break-word;
		font-size: 1rem;
		line-height: 1.4;
	}

	.celda {
		grid-area: 1 / 1;
	}

	.oculto {
		visibility: hidden;
	}
</style>
