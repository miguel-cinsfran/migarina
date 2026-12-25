<script lang="ts">
	import type { Cliente } from '$lib/datos/db';
	import { M } from '$lib/mensajes/ui';
	import EstadoVacio from './EstadoVacio.svelte';
	import FilaDeLista from './FilaDeLista.svelte';

	let { clientes }: { clientes: Cliente[] } = $props();

	function ficha(cliente: Cliente): string {
		if (cliente.telefono) return M.clientes.ficha(cliente.nombre, cliente.telefono);
		return cliente.nombre;
	}
</script>

<section aria-labelledby="lista-de-clientes">
	<h2 id="lista-de-clientes">{M.clientes.listaTitulo}</h2>
	{#if clientes.length === 0}
		<EstadoVacio texto={M.clientes.listaVacia} />
	{:else}
		<ul class="bloque">
			{#each clientes as cliente (cliente.id)}
				<li>
					<FilaDeLista
						texto={cliente.nombre}
						detalle={cliente.telefono ? M.clientes.telefonoDe(cliente.telefono) : undefined}
						etiqueta={ficha(cliente)}
						destino={`/clientes/${cliente.id}`}
					/>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	section {
		display: grid;
		gap: 0.75rem;
	}

	h2,
	ul {
		margin: 0;
	}

	li {
		padding: 0;
		line-height: 1.45;
	}
</style>
