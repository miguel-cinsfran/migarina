<script lang="ts">
	import { formatear } from '$lib/dominio/dinero';
	import { textoDeCantidadDeFamilia } from '$lib/dominio/recetario';
	import type { Ingrediente, Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import EstadoVacio from './EstadoVacio.svelte';
	import FilaDeLista from './FilaDeLista.svelte';

	let {
		ingredientes,
		moneda
	}: {
		ingredientes: Ingrediente[];
		moneda: Moneda;
	} = $props();
</script>

<section aria-labelledby="lista-de-ingredientes">
	<h2 id="lista-de-ingredientes">{M.ingredientes.listaTitulo}</h2>
	{#if ingredientes.length === 0}
		<EstadoVacio texto={M.ingredientes.listaVacia} conMiga={false} />
	{:else}
		<ul class="bloque">
			{#each ingredientes as ingrediente (ingrediente.id)}
				{@const cantidad = textoDeCantidadDeFamilia(ingrediente.cantidadBase, ingrediente.familia)}
				<li>
					<FilaDeLista
						texto={ingrediente.nombre}
						importe={{
							valor: formatear(ingrediente.precioCentavos, moneda),
							nota: M.renglones.por(cantidad)
						}}
						etiqueta={M.ingredientes.ficha(
							ingrediente.nombre,
							formatear(ingrediente.precioCentavos, moneda),
							cantidad
						)}
						destino={`/ingredientes/${ingrediente.id}`}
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
