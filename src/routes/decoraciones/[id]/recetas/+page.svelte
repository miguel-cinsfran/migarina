<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import RecetasQueLlevan from '$lib/componentes/RecetasQueLlevan.svelte';
	import { listarDecoraciones, recetasConDecoracion } from '$lib/datos/consultas';
	import { M } from '$lib/mensajes/ui';

	const decoracionId = page.params.id ?? '';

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
		const [decoraciones, recetas] = await Promise.all([
			listarDecoraciones(),
			recetasConDecoracion(undefined, decoracionId)
		]);
		const decoracion = decoraciones.find((item) => item.id === decoracionId);
		if (!decoracion) {
			noEncontrado = true;
		} else {
			nombre = decoracion.nombre;
			filas = recetas.map((receta) => ({
				recetaId: receta.recetaId,
				nombre: receta.nombre,
				detalle: M.decoraciones.rinde(receta.piezas)
			}));
		}
		cargado = true;
	});
</script>

<svelte:head
	><title
		>{noEncontrado
			? M.decoraciones.noEncontradoTitulo
			: M.comun.tituloDe(
					nombre ? M.decoraciones.tituloRecetasDe(nombre) : M.recetas.cargando
				)}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrado}
		<BotonVolver
			destino={`/decoraciones/${decoracionId}`}
			seccion={M.decoraciones.detalleTituloDefecto}
		/>
		<h1 tabindex="-1">{M.decoraciones.noEncontradoTitulo}</h1>
		<p>{M.decoraciones.noEncontradoTexto}</p>
	{:else}
		<RecetasQueLlevan
			titulo={nombre ? M.decoraciones.tituloRecetasDe(nombre) : undefined}
			vacio={M.decoraciones.vacioRecetas(nombre ?? M.decoraciones.detalleTituloDefecto)}
			cargando={M.recetas.cargando}
			{filas}
		>
			{#snippet volver()}
				<BotonVolver
					destino={`/decoraciones/${decoracionId}`}
					seccion={nombre ?? M.decoraciones.detalleTituloDefecto}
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
