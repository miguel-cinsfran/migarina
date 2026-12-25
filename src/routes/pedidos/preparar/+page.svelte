<script lang="ts">
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import { prepararPedidosPendientes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { M } from '$lib/mensajes/ui';

	const ahora = Date.now();
	const gruposVivos = enVivo('preparar', prepararPedidosPendientes);
	let grupos = $derived(gruposVivos.valor);
</script>

<svelte:head><title>{M.comun.tituloDe(M.preparar.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/pedidos" seccion={M.barra.nombres.pedidos} />
	<h1 tabindex="-1">{M.preparar.titulo}</h1>
	{#if grupos === undefined}
		<p>{M.pedidos.cargando}</p>
	{:else if grupos.length === 0}
		<p>{M.preparar.vacio}</p>
	{:else}
		{#each grupos as grupo (grupo.dia)}
			<section aria-labelledby={`preparar-${grupo.dia || 'sin-fecha'}`}>
				<h2 id={`preparar-${grupo.dia || 'sin-fecha'}`}>
					{M.preparar.tituloDelDia(grupo.dia, ahora)}
				</h2>
				<ul class="bloque">
					{#each grupo.productos as producto (`${producto.tipo}-${producto.refId}`)}
						{#if producto.tipo === 'receta' && producto.tandas !== undefined && producto.piezasPorTanda !== undefined}
							<li>
								<FilaDeAjuste
									titulo={M.preparar.tituloDeProducto(producto.cantidad, producto.nombre)}
									valor={M.preparar.valorTandas(producto.tandas, producto.piezasPorTanda)}
									destino={`/recetas/${producto.refId}/cocinar?tandas=${producto.tandas}` as '/recetas'}
								/>
							</li>
						{:else}
							<li>
								<p class="mercancia">
									<span class="titulo"
										>{M.preparar.tituloDeProducto(producto.cantidad, producto.nombre)}</span
									>
								</p>
							</li>
						{/if}
					{/each}
				</ul>
			</section>
		{/each}
	{/if}
</div>

<style>
	h1,
	h2,
	p,
	ul {
		margin: 0;
	}
	section {
		display: grid;
		gap: 0.6rem;
	}
	li {
		min-width: 0;
	}
	.mercancia {
		display: flex;
		min-height: 56px;
		align-items: center;
		padding: 0.65rem 0.85rem;
		color: var(--color-text-primary);
		font: inherit;
		text-align: left;
	}
	.titulo {
		font-weight: 600;
	}
</style>
