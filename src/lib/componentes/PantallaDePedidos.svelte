<script lang="ts">
	import type { Snippet } from 'svelte';
	import BotonVolver from './BotonVolver.svelte';
	import BuscadorDeLista from './BuscadorDeLista.svelte';
	import ListaDePedidos from './ListaDePedidos.svelte';
	import { obtenerAjustes, type PedidoListado } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { M } from '$lib/mensajes/ui';

	let {
		titulo,
		pedidos,
		vacio,
		fragmento
	}: {
		titulo: string;
		pedidos: PedidoListado[] | undefined;
		vacio: string;
		fragmento?: Snippet;
	} = $props();

	const ajustes = enVivo('ajustes', obtenerAjustes);
	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let identificador = $derived(`buscar-${titulo.toLowerCase().replace(/\s+/g, '-')}`);
</script>

<svelte:head><title>{M.comun.tituloDe(titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/pedidos" seccion={M.barra.nombres.pedidos} />
	<h1 tabindex="-1">{titulo}</h1>
	{#if fragmento}
		{@render fragmento()}
	{/if}
	{#if moneda && pedidos}
		<BuscadorDeLista
			elementos={pedidos}
			nombreDe={(pedido) => M.pedidos.nombreMostrado(pedido.nombreCliente)}
			etiqueta={M.busqueda.pedidos.etiqueta}
			cantidad={M.busqueda.pedidos.cantidad}
			sinResultados={M.busqueda.pedidos.sinResultados}
			{identificador}
		>
			{#snippet lista(filtrados)}
				<ListaDePedidos {titulo} pedidos={filtrados} {moneda} {vacio} sinTitulo />
			{/snippet}
		</BuscadorDeLista>
	{:else}
		<p>{M.pedidos.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
