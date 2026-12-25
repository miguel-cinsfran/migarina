<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import RecetasQueLlevan from '$lib/componentes/RecetasQueLlevan.svelte';
	import { listarIngredientes, recetasConCantidadDeIngrediente } from '$lib/datos/consultas';
	import { textoDeCantidad } from '$lib/dominio/recetario';
	import { M } from '$lib/mensajes/ui';

	const ingredienteId = page.params.id ?? '';

	let nombre = $state<string>();
	let filas = $state<{ recetaId: string; nombre: string; detalle: string }[] | undefined>();
	let noEncontrado = $state(false);
	let cargado = $state(false);
	let focoPuesto = false;

	$effect(() => {
		if (focoPuesto || !cargado) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	onMount(async () => {
		const [ingredientes, recetas] = await Promise.all([
			listarIngredientes(),
			recetasConCantidadDeIngrediente(undefined, ingredienteId)
		]);
		const ingrediente = ingredientes.find((item) => item.id === ingredienteId);
		if (!ingrediente) {
			noEncontrado = true;
		} else {
			nombre = ingrediente.nombre;
			filas = recetas.map((receta) => ({
				recetaId: receta.recetaId,
				nombre: receta.nombre,
				detalle: receta.cantidades
					.map((cantidad) => textoDeCantidad(cantidad.cantidad, cantidad.unidad))
					.join(', ')
			}));
		}
		cargado = true;
	});
</script>

<svelte:head
	><title
		>{noEncontrado
			? M.ingredientes.noEncontradoTitulo
			: M.comun.tituloDe(
					nombre ? M.ingredientes.tituloRecetasDe(nombre) : M.recetas.cargando
				)}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrado}
		<BotonVolver
			destino={`/ingredientes/${ingredienteId}`}
			seccion={M.ingredientes.detalleTituloDefecto}
		/>
		<h1 tabindex="-1">{M.ingredientes.noEncontradoTitulo}</h1>
		<p>{M.ingredientes.noEncontradoTexto}</p>
	{:else}
		<RecetasQueLlevan
			titulo={nombre ? M.ingredientes.tituloRecetasDe(nombre) : undefined}
			vacio={M.ingredientes.vacioRecetas(nombre ?? M.ingredientes.detalleTituloDefecto)}
			cargando={M.recetas.cargando}
			{filas}
		>
			{#snippet volver()}
				<BotonVolver
					destino={`/ingredientes/${ingredienteId}`}
					seccion={nombre ?? M.ingredientes.detalleTituloDefecto}
				/>
			{/snippet}
		</RecetasQueLlevan>
	{/if}
</div>

<style>
	p {
		margin: 0;
	}
</style>
