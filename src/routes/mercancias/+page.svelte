<script lang="ts">
	import { resolve } from '$app/paths';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import BuscadorDeLista from '$lib/componentes/BuscadorDeLista.svelte';
	import ListaDeMercancias from '$lib/componentes/ListaDeMercancias.svelte';
	import MigaDeSeccion from '$lib/componentes/MigaDeSeccion.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import { listarMercanciasConCosto, obtenerAjustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	const mercanciasVivas = enVivo('mercancias', listarMercanciasConCosto);

	let mercancias = $derived(mercanciasVivas.valor ?? []);
	let moneda = $derived(ajustes.valor?.moneda);
</script>

<svelte:head><title>{M.comun.tituloDe(M.barra.nombres.mercancias)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/compras" seccion={M.barra.nombres.compras} />
	<h1 tabindex="-1">{M.barra.nombres.mercancias}</h1>
	{#if mercanciasVivas.valor?.length === 0}
		<p>{M.mercancias.descripcion}</p>
	{/if}
	<a
		class="boton-principal"
		href={resolve('/mercancias/nueva')}
		onclick={() => sonido.reproducir('nuevo')}
		><Mas tamano="1.25em" />{M.mercancias.formMercanciaTitulo}</a
	>
	<MigaDeSeccion seccion="mercancias" />
	{#if moneda && mercanciasVivas.valor}
		<BuscadorDeLista
			elementos={mercancias}
			nombreDe={(mercancia) => mercancia.nombre}
			etiqueta={M.busqueda.mercancias.etiqueta}
			cantidad={M.busqueda.mercancias.cantidad}
			sinResultados={M.busqueda.mercancias.sinResultados}
			identificador="buscar-mercancias"
		>
			{#snippet lista(filtrados)}
				<ListaDeMercancias mercancias={filtrados} {moneda} />
			{/snippet}
		</BuscadorDeLista>
	{:else}
		<p>{M.mercancias.cargando}</p>
	{/if}
</div>
