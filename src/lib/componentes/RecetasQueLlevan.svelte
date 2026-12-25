<script lang="ts">
	import type { Snippet } from 'svelte';
	import { M } from '$lib/mensajes/ui';
	import EstadoVacio from './EstadoVacio.svelte';
	import FilaDeLista from './FilaDeLista.svelte';

	let {
		titulo,
		vacio,
		cargando,
		filas,
		volver
	}: {
		titulo?: string;
		vacio: string;
		cargando: string;
		filas: { recetaId: string; nombre: string; detalle: string }[] | undefined;
		volver: Snippet;
	} = $props();
</script>

<div class="pantalla">
	{@render volver()}
	{#if titulo}
		<h1 tabindex="-1">{titulo}</h1>
	{/if}
	{#if filas === undefined}
		<p>{cargando}</p>
	{:else if filas.length === 0}
		<EstadoVacio texto={vacio} />
	{:else}
		<ul class="bloque">
			{#each filas as fila (fila.recetaId)}
				<li>
					<FilaDeLista
						texto={fila.nombre}
						detalle={fila.detalle}
						etiqueta={M.comun.nombreConDetalle(fila.nombre, fila.detalle)}
						destino={`/recetas/${fila.recetaId}`}
					/>
				</li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	h1 {
		margin: 0;
	}
</style>
