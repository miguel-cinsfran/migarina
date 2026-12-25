<script lang="ts">
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import MuestraDeSonidos from '$lib/componentes/MuestraDeSonidos.svelte';
	import SeleccionDeSonidos from '$lib/componentes/SeleccionDeSonidos.svelte';
	import { db } from '$lib/datos/db';
	import { guardarAjustes, obtenerAjustes, type Ajustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { M } from '$lib/mensajes/ui';

	const ajustesVivos = enVivo('ajustes', obtenerAjustes);

	async function guardarCambios(cambios: Partial<Omit<Ajustes, 'id'>>) {
		await guardarAjustes(db, cambios);
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.ajustes.sonidosTitulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.ajustes.sonidosTitulo}</h1>
	{#if ajustesVivos.valor}
		<SeleccionDeSonidos sonidos={ajustesVivos.valor.sonidos} onGuardarAjustes={guardarCambios} />
		<MuestraDeSonidos />
	{:else}
		<p>{M.ajustes.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
