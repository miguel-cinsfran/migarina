<script lang="ts">
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';
	import { registrarVolver, quitarVolver } from '$lib/navegacion/atras-pantalla';
	import { paradaDeVuelta } from '$lib/navegacion/recorrido';
	import { irAtras } from '$lib/navegacion/volver';
	import { onMount } from 'svelte';
	import FlechaIzquierda from './iconos/FlechaIzquierda.svelte';

	let { destino, seccion }: { destino: string; seccion: string } = $props();
	let parada = $derived(paradaDeVuelta(destino, seccion));

	function volver() {
		sonido.reproducir('volver');
		void irAtras(destino, seccion).catch(() => undefined);
	}

	onMount(() => {
		registrarVolver(volver);
		return () => quitarVolver(volver);
	});
</script>

<button type="button" class="volver" aria-label={M.comun.volverA(parada.nombre)} onclick={volver}
	><FlechaIzquierda tamano="1.25em" />{M.comun.botonVolver}</button
>

<style>
	/* Sin caja: es un escape, no una acción, y no compite con la principal. Los
	   márgenes descuentan el aire que el área de toque deja alrededor del texto. */
	.volver {
		display: inline-flex;
		align-items: center;
		justify-self: start;
		gap: 0.5rem;
		min-height: 48px;
		margin-block: -0.5rem -0.75rem;
		padding: 0 0.75rem 0 0;
		border: 0;
		background: transparent;
		color: var(--color-accent);
		font: inherit;
		font-weight: 700;
	}
</style>
