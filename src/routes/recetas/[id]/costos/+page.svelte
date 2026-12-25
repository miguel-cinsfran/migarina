<script lang="ts">
	import { page } from '$app/state';
	import EdicionDeReceta from '$lib/componentes/EdicionDeReceta.svelte';
	import ResumenDeReceta from '$lib/componentes/ResumenDeReceta.svelte';
	import { listarLineas, type LineaConIngrediente } from '$lib/datos/consultas';
	import { M } from '$lib/mensajes/ui';

	const id = page.params.id ?? '';
	let lineas = $state<LineaConIngrediente[]>();

	async function cargarLineas() {
		lineas = await listarLineas(undefined, id);
	}
</script>

<EdicionDeReceta recetaId={id} titulo={M.recetas.tituloCostosDe} alCargar={cargarLineas}>
	{#snippet children({ receta, resumen, moneda })}
		{#if lineas}
			<ResumenDeReceta
				{resumen}
				{moneda}
				lineas={lineas ?? []}
				vacia={lineas.length === 0}
				soloDentro={receta.soloDentro}
			/>
		{/if}
	{/snippet}
</EdicionDeReceta>
