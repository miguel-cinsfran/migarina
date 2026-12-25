<script lang="ts">
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import Respaldo from '$lib/componentes/Respaldo.svelte';
	import { M } from '$lib/mensajes/ui';
</script>

<svelte:head><title>{M.comun.tituloDe(M.ajustes.respaldoTitulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.ajustes.respaldoTitulo}</h1>
	<Respaldo mostrarTitulo={false} />
</div>

<style>
	h1 {
		margin: 0;
	}
</style>
