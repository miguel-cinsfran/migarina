<script lang="ts">
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import { M } from '$lib/mensajes/ui';
	import { VERSION } from '$lib/version';
</script>

<svelte:head><title>{M.comun.tituloDe(M.ajustes.acerca.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.ajustes.acerca.titulo}</h1>
	<p>{M.ajustes.acerca.version(VERSION)}</p>
	<p>{M.ajustes.acerca.hechaPor}</p>
	<p>{M.ajustes.acerca.datos}</p>
	<p>{M.ajustes.acerca.creditos}</p>
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
