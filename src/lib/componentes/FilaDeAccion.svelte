<script lang="ts">
	import type { Component } from 'svelte';
	import ChevronDerecha from './iconos/ChevronDerecha.svelte';

	let {
		texto,
		icono: Icono,
		href,
		target,
		rel,
		onclick,
		abre = false,
		ocupado = false
	}: {
		texto: string;
		icono: Component<{ tamano?: string; clase?: string }>;
		href?: string;
		target?: string;
		rel?: string;
		onclick?: () => void;
		abre?: boolean;
		ocupado?: boolean;
	} = $props();

	function pulsar() {
		if (ocupado) return;
		onclick?.();
	}
</script>

{#if href}
	<!-- eslint-disable svelte/no-navigation-without-resolve -->
	<a class="fila" data-con-icono="" {href} {target} {rel} onclick={pulsar}>
		<Icono tamano="1.5em" clase="icono-de-fila" />
		<span class="titulo">{texto}</span>
		{#if abre}
			<ChevronDerecha tamano="1.25em" />
		{/if}
	</a>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{:else}
	<button
		type="button"
		class="fila"
		data-con-icono=""
		disabled={ocupado ? true : undefined}
		onclick={pulsar}
	>
		<Icono tamano="1.5em" clase="icono-de-fila" />
		<span class="titulo">{texto}</span>
		{#if abre}
			<ChevronDerecha tamano="1.25em" />
		{/if}
	</button>
{/if}

<style>
	.fila {
		display: flex;
		min-height: 56px;
		width: 100%;
		align-items: center;
		gap: 0.75rem;
		padding: 0.7rem 0.9rem;
		border-radius: 0;
		background: transparent;
		color: var(--color-text-primary);
		font: inherit;
		text-align: left;
		text-decoration: none;
	}

	.fila :global(.icono-de-fila) {
		margin-inline: 0.125em;
		color: var(--color-accent);
		flex-shrink: 0;
	}

	.titulo {
		flex: 1;
		min-width: 0;
		font-weight: 600;
		text-decoration: none;
	}

	.fila :global(svg) {
		flex-shrink: 0;
	}

	.fila:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: -2px;
	}
</style>
