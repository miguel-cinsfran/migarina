<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeNombre from '$lib/componentes/FormularioDeNombre.svelte';
	import { listarIngredientes, renombrarIngrediente } from '$lib/datos/consultas';
	import type { Ingrediente } from '$lib/dominio/tipos';
	import { irAtras } from '$lib/navegacion/volver';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let ingrediente = $state<Ingrediente>();
	let noEncontrado = $state(false);
	let ingredienteId = $derived(page.params.id ?? '');

	async function cargar() {
		const encontrado = (await listarIngredientes()).find((item) => item.id === ingredienteId);
		if (!encontrado) noEncontrado = true;
		else ingrediente = encontrado;
		await tick();
		enfocarLlegada();
	}

	async function guardar(nombre: string) {
		await renombrarIngrediente(undefined, ingredienteId, nombre);
		ingrediente = { ...ingrediente!, nombre };
		const aviso = M.ingredientes.nombreGuardado;
		await irAtras(`/ingredientes/${ingredienteId}`, nombre);
		avisar(aviso);
		sonido.reproducir('guardado');
	}

	onMount(cargar);
</script>

<svelte:head
	><title
		>{ingrediente
			? M.ingredientes.tituloNombreDe(ingrediente.nombre)
			: noEncontrado
				? M.ingredientes.noEncontradoTitulo
				: M.ingredientes.detalleTituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrado}
		<BotonVolver destino="/ingredientes" seccion={M.barra.nombres.ingredientes} />
		<h1 tabindex="-1">{M.ingredientes.noEncontradoTitulo}</h1>
		<p>{M.ingredientes.noEncontradoTexto}</p>
	{:else if ingrediente}
		<BotonVolver destino={`/ingredientes/${ingredienteId}`} seccion={ingrediente.nombre} />
		<h1 tabindex="-1">{M.ingredientes.tituloNombreDe(ingrediente.nombre)}</h1>
		<FormularioDeNombre
			etiqueta={M.comun.etiquetaNombre}
			inicial={ingrediente.nombre}
			textoBoton={M.ingredientes.formNombreBoton}
			onGuardado={guardar}
			alFallar={() => sonido.reproducir('error')}
			identificador="nombre"
		/>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
