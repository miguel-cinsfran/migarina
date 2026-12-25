<script lang="ts">
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import SeleccionDeAspecto from '$lib/componentes/SeleccionDeAspecto.svelte';
	import SeleccionDeMovimiento from '$lib/componentes/SeleccionDeMovimiento.svelte';
	import { M } from '$lib/mensajes/ui';
</script>

<svelte:head><title>{M.comun.tituloDe(M.ajustes.aspecto.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.ajustes.aspecto.titulo}</h1>
	<SeleccionDeAspecto mostrarTitulo={false} />
	<SeleccionDeMovimiento />
</div>

<style>
	h1 {
		margin: 0;
	}
</style>
