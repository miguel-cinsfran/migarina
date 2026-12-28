<script lang="ts">
	import { resolve } from '$app/paths';
	import { listarIngredientes, obtenerAjustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import BuscadorDeLista from '$lib/componentes/BuscadorDeLista.svelte';
	import ListaDeIngredientes from '$lib/componentes/ListaDeIngredientes.svelte';
	import MigaDeSeccion from '$lib/componentes/MigaDeSeccion.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	const ingredientesVivos = enVivo('ingredientes', listarIngredientes);

	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let ingredientes = $derived(ingredientesVivos.valor ?? []);
</script>

<svelte:head><title>{M.comun.tituloDe(M.barra.nombres.ingredientes)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/compras" seccion={M.barra.nombres.compras} />
	<h1 tabindex="-1">{M.barra.nombres.ingredientes}</h1>
	{#if ingredientesVivos.valor?.length === 0}
		<p>{M.ingredientes.descripcion}</p>
	{/if}
	<a
		class="boton-principal"
		href={resolve('/ingredientes/nuevo')}
		onclick={() => sonido.reproducir('nuevo')}><Mas tamano="1.25em" />{M.ingredientes.formTitulo}</a
	>
	<MigaDeSeccion seccion="ingredientes" />
	{#if moneda && ingredientesVivos.valor}
		<BuscadorDeLista
			elementos={ingredientes}
			nombreDe={(ingrediente) => ingrediente.nombre}
			etiqueta={M.busqueda.ingredientes.etiqueta}
			cantidad={M.busqueda.ingredientes.cantidad}
			sinResultados={M.busqueda.ingredientes.sinResultados}
			identificador="buscar-ingredientes"
		>
			{#snippet lista(filtrados)}
				<ListaDeIngredientes ingredientes={filtrados} {moneda} />
			{/snippet}
		</BuscadorDeLista>
	{:else}
		<p>{M.ingredientes.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
