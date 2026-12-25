<script lang="ts">
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import AjustesDeMiga from '$lib/componentes/AjustesDeMiga.svelte';
	import { M } from '$lib/mensajes/ui';
</script>

<svelte:head><title>{M.comun.tituloDe(M.ajustes.miga.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.ajustes.miga.titulo}</h1>
	<AjustesDeMiga />
</div>

<style>
	h1 {
		margin: 0;
	}
</style>
