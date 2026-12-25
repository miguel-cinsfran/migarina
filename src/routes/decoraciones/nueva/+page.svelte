<script lang="ts">
	import { onMount } from 'svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeDecoracion from '$lib/componentes/FormularioDeDecoracion.svelte';
	import { crearDecoracion, obtenerAjustes, type DatosDeDecoracion } from '$lib/datos/consultas';
	import type { Moneda } from '$lib/dominio/tipos';
	import { irAtras } from '$lib/navegacion/volver';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let moneda = $state<Moneda | null>(null);

	onMount(async () => {
		const ajustes = await obtenerAjustes();
		moneda = ajustes.moneda;
	});

	async function guardar(datos: DatosDeDecoracion) {
		await crearDecoracion(undefined, datos);
		await irAtras('/decoraciones', M.decoraciones.titulo);
		avisar(M.comun.agregado(datos.nombre));
		sonido.reproducir('guardado');
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.decoraciones.agregarTitulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/decoraciones" seccion={M.decoraciones.titulo} />
	<h1 tabindex="-1">{M.decoraciones.agregarTitulo}</h1>
	{#if moneda}
		<FormularioDeDecoracion
			{moneda}
			textoBoton={M.decoraciones.botonGuardar}
			onGuardado={guardar}
			alFallar={() => sonido.reproducir('error')}
			identificador="decoracion"
		/>
	{:else}
		<p>{M.decoraciones.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
