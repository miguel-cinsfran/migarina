<script lang="ts">
	import { resolve } from '$app/paths';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import BuscadorDeLista from '$lib/componentes/BuscadorDeLista.svelte';
	import ListaDeClientes from '$lib/componentes/ListaDeClientes.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import { listarClientes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	const clientesVivos = enVivo('clientes', listarClientes);

	let clientes = $derived(clientesVivos.valor ?? []);
</script>

<svelte:head><title>{M.comun.tituloDe(M.clientes.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/pedidos" seccion={M.barra.nombres.pedidos} />
	<h1 tabindex="-1">{M.clientes.titulo}</h1>
	{#if clientesVivos.valor?.length === 0}
		<p>{M.clientes.descripcion}</p>
	{/if}
	<a
		class="boton-principal"
		href={resolve('/clientes/nuevo')}
		onclick={() => sonido.reproducir('nuevo')}><Mas tamano="1.25em" />{M.clientes.agregarTitulo}</a
	>
	{#if clientesVivos.valor}
		<BuscadorDeLista
			elementos={clientes}
			nombreDe={(cliente) => cliente.nombre}
			etiqueta={M.busqueda.clientes.etiqueta}
			cantidad={M.busqueda.clientes.cantidad}
			sinResultados={M.busqueda.clientes.sinResultados}
			identificador="buscar-clientes"
		>
			{#snippet lista(filtrados)}
				<ListaDeClientes clientes={filtrados} />
			{/snippet}
		</BuscadorDeLista>
	{:else}
		<p>{M.clientes.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
