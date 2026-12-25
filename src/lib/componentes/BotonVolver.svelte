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

<button
	type="button"
	class="boton-secundario volver"
	aria-label={M.comun.volverA(parada.nombre)}
	onclick={volver}><FlechaIzquierda tamano="1.25em" />{M.comun.botonVolver}</button
>

<style>
	/* Ancho del contenido y a la izquierda: es un escape, no una accion principal. */
	.volver {
		width: auto;
		justify-self: start;
	}
</style>
