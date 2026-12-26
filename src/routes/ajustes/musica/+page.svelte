<script lang="ts">
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import AjustesDeMusica from '$lib/componentes/AjustesDeMusica.svelte';
	import { M } from '$lib/mensajes/ui';
</script>

<svelte:head><title>{M.comun.tituloDe(M.ajustes.musica.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.ajustes.musica.titulo}</h1>
	<AjustesDeMusica />
</div>

<style>
	h1 {
		margin: 0;
	}
</style>
