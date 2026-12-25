<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import EdicionDeReceta from '$lib/componentes/EdicionDeReceta.svelte';
	import { pasosDePreparacion } from '$lib/dominio/recetario';
	import { M } from '$lib/mensajes/ui';

	const id = page.params.id ?? '';
</script>

<EdicionDeReceta recetaId={id} titulo={M.recetas.tituloPreparacionDe}>
	{#snippet children({ receta })}
		{@const pasos = pasosDePreparacion(receta.preparacion)}
		{#if pasos.length === 0}
			<p>{M.recetas.verSinPreparacion}</p>
		{:else}
			<ol>
				{#each pasos as paso, indice (indice)}
					<li>{paso}</li>
				{/each}
			</ol>
		{/if}
		<a class="boton-secundario" href={resolve(`/recetas/${id}/editar` as '/recetas')}>
			{M.recetas.botonEditarPreparacion}
		</a>
	{/snippet}
</EdicionDeReceta>

<style>
	p {
		margin: 0;
	}
	ol {
		list-style: none;
		counter-reset: paso;
		margin: 0;
		padding-left: 0;
		display: grid;
		gap: 0.5rem;
	}
	ol li {
		counter-increment: paso;
		position: relative;
		padding-left: 1.75rem;
		line-height: 1.45;
	}
	ol li::before {
		content: counter(paso) '. ' / '';
		position: absolute;
		left: 0;
		font-weight: 700;
		color: var(--color-accent);
	}
</style>
