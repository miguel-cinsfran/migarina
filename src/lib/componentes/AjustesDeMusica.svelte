<script lang="ts">
	import { onMount } from 'svelte';
	import { M } from '$lib/mensajes/ui';
	import { AJUSTES } from '$lib/preferencias/ajustes';
	import { musica } from '$lib/sonido/musica';
	import DeslizadorVolumen from './DeslizadorVolumen.svelte';
	import FilaInterruptor from './FilaInterruptor.svelte';

	let estado = $state({
		activada: AJUSTES.musica.activada.leer(),
		volumen: AJUSTES.musica.volumen.leer()
	});

	onMount(() => {
		estado = {
			activada: AJUSTES.musica.activada.leer(),
			volumen: AJUSTES.musica.volumen.leer()
		};
	});

	function cambiarActivada(valor: boolean) {
		estado.activada = valor;
		musica.activar(valor);
	}

	function cambiarVolumen(valor: number) {
		estado.volumen = valor;
		musica.cambiarVolumen(valor);
	}
</script>

<div class="ajustes">
	<div class="bloque">
		<FilaInterruptor
			nombre={M.ajustes.musica.interruptor}
			activado={estado.activada}
			alCambiar={cambiarActivada}
		/>
		<DeslizadorVolumen
			nombre={M.ajustes.musica.volumen}
			valor={estado.volumen}
			paso={5}
			alMover={cambiarVolumen}
			alSoltar={cambiarVolumen}
		/>
	</div>
</div>

<style>
	.ajustes {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}
</style>
