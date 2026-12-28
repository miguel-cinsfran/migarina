<script lang="ts">
	import type { Component } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';
	import ChevronDerecha from './iconos/ChevronDerecha.svelte';

	let {
		titulo,
		valor,
		destino,
		icono: Icono
	}: {
		titulo: string;
		valor?: string;
		destino: Pathname;
		icono?: Component<{ tamano?: string; clase?: string }>;
	} = $props();

	function abrir() {
		sonido.reproducir('abrir');
		void goto(resolve(destino as '/')).catch(() => undefined);
	}
</script>

<button
	type="button"
	class="fila"
	data-con-icono={Icono ? '' : undefined}
	data-abre={destino}
	aria-label={M.ajustes.nombreDeFila(titulo, valor)}
	onclick={abrir}
>
	{#if Icono}
		<Icono tamano="1.5em" clase="icono-de-fila" />
	{/if}
	<span class="textos">
		<span class="titulo">{titulo}</span>
		{#if valor}
			<span class="valor">{valor}</span>
		{/if}
	</span>
	<ChevronDerecha tamano="1.25em" />
</button>

<style>
	/* Fila del índice: botón a lo ancho, alto mínimo de dedo grande. */
	.fila {
		display: flex;
		min-height: 56px;
		width: 100%;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.7rem 0.9rem;
		border: 0;
		border-radius: 0;
		background: transparent;
		color: var(--color-text-primary);
		font: inherit;
		text-align: left;
	}

	.textos {
		display: grid;
		gap: 0.15rem;
		flex: 1;
		min-width: 0;
	}

	.fila :global(.icono-de-fila) {
		margin-inline: 0.125em;
		color: var(--color-accent);
		flex-shrink: 0;
	}

	.titulo {
		font-weight: 600;
	}

	.valor {
		color: var(--color-text-secondary);
		text-wrap: pretty;
	}

	.fila :global(svg) {
		flex-shrink: 0;
	}

	/* El anillo se dibuja hacia adentro para no salirse del bloque. */
	.fila:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: -2px;
	}
</style>
