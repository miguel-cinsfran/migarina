<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeLoQueHay from '$lib/componentes/FormularioDeLoQueHay.svelte';
	import { listaDelMercado } from '$lib/datos/consultas';
	import { interpretarCantidad } from '$lib/dominio/entrada';
	import type { ItemDeMercado } from '$lib/dominio/mercado';
	import { guardarListaGuardada, leerListaGuardada } from '$lib/mercado/lista-guardada';
	import { M } from '$lib/mensajes/ui';
	import { irAtras } from '$lib/navegacion/volver';
	import { sonido } from '$lib/sonido/sonido';

	const guardada = leerListaGuardada();
	let ingredientes = $state<ItemDeMercado[]>([]);
	let valores = $state<Record<string, string>>(
		Object.fromEntries(
			Object.entries(guardada?.enCasa ?? {}).map(([id, cantidad]) => [id, String(cantidad)])
		)
	);
	let cargando = $state(guardada !== null);

	onMount(() => {
		void tick().then(() => enfocarLlegada());
		if (!guardada) return;
		const pedidos = Object.entries(guardada.tandas)
			.map(([recetaId, texto]) => ({ recetaId, tandas: interpretarCantidad(texto) ?? 0 }))
			.filter((pedido) => pedido.tandas > 0);
		void listaDelMercado(undefined, pedidos).then((necesidades) => {
			ingredientes = necesidades.items;
			cargando = false;
		});
	});

	async function guardar(enCasa: Record<string, number>) {
		if (!guardada) return;
		guardarListaGuardada({ ...guardada, enCasa });
		sonido.reproducir('guardado');
		avisar(M.mercado.avisoListaActualizada);
		void irAtras('/mercado', M.mercado.titulo).catch(() => undefined);
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.mercado.tituloEnCasa)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/mercado" seccion={M.mercado.titulo} />
	<h1 tabindex="-1">{M.mercado.tituloEnCasa}</h1>
	{#if !guardada}
		<p>{M.mercado.sinListaEmpezada}</p>
	{:else if cargando}
		<p>{M.mercado.cargando}</p>
	{:else if ingredientes.length === 0}
		<p>{M.mercado.sinIngredientesEnCasa}</p>
	{:else}
		<FormularioDeLoQueHay
			{ingredientes}
			bind:valores
			onGuardar={guardar}
			alFallar={() => sonido.reproducir('error')}
		/>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
