<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Snippet } from 'svelte';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import Lapiz from './iconos/Lapiz.svelte';

	let {
		titulo,
		identificador,
		children,
		destinoDeEditar,
		etiquetaDeEditar
	}: {
		titulo: string;
		identificador: string;
		children?: Snippet;
		destinoDeEditar?: string;
		etiquetaDeEditar?: string;
	} = $props();
</script>

<section aria-labelledby={identificador}>
	<div class="encabezado">
		<h2 id={identificador}>{titulo}</h2>
		{#if destinoDeEditar}
			<a
				class="editar"
				href={resolve(destinoDeEditar as '/recetas')}
				aria-label={etiquetaDeEditar ?? `${M.recetas.botonEditar} ${titulo.toLowerCase()}`}
				onclick={() => sonido.reproducir('abrir')}
				><Lapiz tamano="1.25em" />{M.recetas.botonEditar}</a
			>
		{/if}
	</div>
	{@render children?.()}
</section>

<style>
	section {
		display: grid;
		gap: 0.6rem;
	}
	.encabezado {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
	}
	h2 {
		flex: 1 1 auto;
		margin: 0;
	}
	.editar {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
		flex: 0 0 auto;
		min-width: 44px;
		min-height: 44px;
		margin-left: auto;
		padding: 0.35rem 0.6rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-raised);
		color: var(--color-accent);
		font-weight: 700;
		text-decoration: none;
	}
</style>
