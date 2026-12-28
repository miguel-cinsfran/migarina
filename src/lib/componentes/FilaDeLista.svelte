<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Dibujo } from '$lib/dominio/dibujos';
	import { sonido } from '$lib/sonido/sonido';
	import DibujoDeReceta from './DibujoDeReceta.svelte';
	import ChevronDerecha from './iconos/ChevronDerecha.svelte';

	let {
		texto,
		detalle,
		precio,
		importe,
		destino,
		etiqueta,
		marca,
		dibujo
	}: {
		texto: string;
		detalle?: string;
		precio?: string;
		importe?: { valor: string; nota?: string };
		destino: string;
		etiqueta?: string;
		marca?: { texto: string; tono: 'error' | 'aviso' };
		dibujo?: Dibujo;
	} = $props();

	// La frase completa llega hecha desde la lista; si no llega, se arma
	// como antes para que el lector no pegue las partes sin espacio.
	let nombre = $derived(
		etiqueta ??
			(precio && detalle
				? `${texto} ${precio}. ${detalle}`
				: precio
					? `${texto} ${precio}.`
					: detalle
						? `${texto} ${detalle}`
						: texto)
	);

	function abrir() {
		sonido.reproducir('abrir');
		// El destino ya viene como ruta concreta: la conversión solo fija
		// el tipo que pide resolve para una ruta con parámetro.
		void goto(resolve(destino as '/pedidos')).catch(() => undefined);
	}
</script>

<button
	type="button"
	class="fila"
	data-con-icono={dibujo ? '' : undefined}
	data-abre={destino}
	aria-label={nombre}
	onclick={abrir}
>
	{#if dibujo}
		<DibujoDeReceta {dibujo} clase="icono-de-fila" />
	{/if}
	<span class="textos">
		<span class="renglon">
			<span class="principal"
				>{texto}{#if marca}<span class="marca {marca.tono}">{marca.texto}</span>{/if}</span
			>
			{#if precio}
				<span class="precio cifra">{precio}</span>
			{:else if importe}
				<span class="importe cifra">{importe.valor}</span>
			{/if}
		</span>
		{#if detalle || importe?.nota}
			<span class="renglon">
				{#if detalle}
					<span class="detalle">{detalle}</span>
				{/if}
				{#if importe?.nota}
					<span class="nota">{importe.nota}</span>
				{/if}
			</span>
		{/if}
	</span>
	<ChevronDerecha tamano="1.25em" />
</button>

<style>
	/* Botón a lo ancho dentro de la fila: sin caja propia, la línea fina la
	   pone el li que lo envuelve, como en las listas de hoy. */
	.fila {
		display: flex;
		min-height: 56px;
		width: 100%;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.7rem 0.9rem;
		border: 0;
		background: transparent;
		color: var(--color-text-primary);
		font: inherit;
		text-align: left;
		line-height: 1.45;
	}

	.fila :global(.icono-de-fila) {
		color: var(--color-accent);
		flex-shrink: 0;
	}

	.fila :global(svg) {
		flex-shrink: 0;
	}

	.textos {
		display: grid;
		flex: 1;
		gap: 0.15rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.renglon {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.75rem;
	}

	.principal,
	.detalle {
		flex: 1 1 9rem;
		min-width: 0;
	}

	.principal {
		font-weight: 600;
	}

	.precio,
	.importe,
	.nota {
		margin-left: auto;
		text-align: right;
		flex: 0 0 auto;
	}

	.precio {
		color: var(--color-accent-warm);
		font-size: 1.2em;
		font-weight: 700;
	}

	.importe {
		color: var(--color-text-primary);
		font-size: 1.1em;
		font-weight: 700;
	}

	.nota {
		color: var(--color-text-secondary);
		font-size: 0.9rem;
	}

	.detalle {
		color: var(--color-text-secondary);
	}

	.marca {
		display: inline-block;
		margin-left: 0.45rem;
		padding: 0.1rem 0.4rem;
		border: 1px solid currentColor;
		border-radius: var(--radio-control);
		background: transparent;
		font-size: 0.875rem;
		font-weight: 700;
		line-height: 1.35;
		white-space: nowrap;
	}

	.marca.error {
		color: var(--color-error);
	}

	.marca.aviso {
		color: var(--color-aviso);
	}

	.fila:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}
</style>
