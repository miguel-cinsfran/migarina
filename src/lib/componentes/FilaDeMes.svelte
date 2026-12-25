<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Pathname } from '$app/types';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import ChevronDerecha from './iconos/ChevronDerecha.svelte';

	let {
		titulo,
		vendido,
		ganancia,
		destino,
		proporcion
	}: {
		titulo: string;
		vendido: string;
		ganancia: string;
		destino: Pathname;
		proporcion?: number;
	} = $props();

	function abrir() {
		sonido.reproducir('abrir');
		void goto(resolve(destino as '/')).catch(() => undefined);
	}
</script>

<button
	type="button"
	class="fila"
	data-abre={destino}
	aria-label={M.ajustes.nombreDeFila(titulo, M.ventas.fila(vendido, ganancia))}
	onclick={abrir}
>
	<span class="textos" aria-hidden="true">
		<span class="titulo">{titulo}</span>
		<span class="cifras">
			<span class="cifra">{M.ventas.etiquetaVendido} {vendido}</span>
			<span class="cifra">{M.ventas.etiquetaGanancia} {ganancia}</span>
		</span>
		{#if proporcion !== undefined}
			<span class="barra" style:width={`${proporcion * 100}%`}></span>
		{/if}
	</span>
	<ChevronDerecha tamano="1.25em" />
</button>

<style>
	.fila {
		display: flex;
		min-height: 56px;
		width: 100%;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.65rem 0.85rem;
		border: 0;
		border-radius: 0;
		background: transparent;
		color: var(--color-text-primary);
		font: inherit;
		text-align: left;
	}

	.textos {
		display: grid;
		gap: 0.25rem;
		flex: 1;
		min-width: 0;
	}

	.titulo {
		font-weight: 600;
	}

	.cifras {
		display: flex;
		flex-wrap: wrap;
		gap: 0.15rem 0.75rem;
		color: var(--color-text-secondary);
	}

	.barra {
		display: block;
		height: 0.5rem;
		max-width: 100%;
		border-radius: var(--radio-control);
		background: var(--color-accent);
	}

	.fila :global(svg) {
		flex-shrink: 0;
	}

	.fila:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: -2px;
	}
</style>
