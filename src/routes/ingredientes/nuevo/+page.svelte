<script lang="ts">
	import { onMount } from 'svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeIngrediente from '$lib/componentes/FormularioDeIngrediente.svelte';
	import { crearIngrediente, obtenerAjustes, type DatosDeIngrediente } from '$lib/datos/consultas';
	import type { Moneda } from '$lib/dominio/tipos';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	let moneda = $state<Moneda | null>(null);

	onMount(async () => {
		const ajustes = await obtenerAjustes();
		moneda = ajustes.moneda;
	});

	async function guardarIngrediente(datos: DatosDeIngrediente) {
		await crearIngrediente(undefined, datos);
		avisar(M.comun.agregado(datos.nombre));
		sonido.reproducir('guardado');
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.ingredientes.formTitulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ingredientes" seccion={M.barra.nombres.ingredientes} />
	<h1 tabindex="-1">{M.ingredientes.formTitulo}</h1>
	{#if moneda}
		<FormularioDeIngrediente
			{moneda}
			mostrarTitulo={false}
			borrador="ingrediente-nuevo"
			onGuardado={guardarIngrediente}
			alFallar={() => sonido.reproducir('error')}
		/>
	{:else}
		<p>{M.ingredientes.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
