<script lang="ts">
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import MigaDeSeccion from '$lib/componentes/MigaDeSeccion.svelte';
	import Caja from '$lib/componentes/iconos/Caja.svelte';
	import Huevo from '$lib/componentes/iconos/Huevo.svelte';
	import Lista from '$lib/componentes/iconos/Lista.svelte';
	import { listarIngredientes, listarMercanciasConCosto } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { M } from '$lib/mensajes/ui';

	const ingredientesVivos = enVivo('ingredientes', listarIngredientes);
	const mercanciasVivas = enVivo('mercancias', listarMercanciasConCosto);
</script>

<svelte:head><title>{M.comun.tituloDe(M.barra.nombres.compras)}</title></svelte:head>

<div class="pantalla">
	<h1 tabindex="-1">{M.barra.nombres.compras}</h1>
	<MigaDeSeccion seccion="compras" />
	{#if ingredientesVivos.valor && mercanciasVivas.valor}
		<ul class="bloque">
			<li>
				<FilaDeAjuste
					titulo={M.mercado.titulo}
					valor={M.compras.valorMercado}
					icono={Lista}
					destino="/mercado"
				/>
			</li>
			<li>
				<FilaDeAjuste
					titulo={M.barra.nombres.ingredientes}
					valor={M.compras.valorIngredientes(ingredientesVivos.valor.length)}
					icono={Huevo}
					destino="/ingredientes"
				/>
			</li>
			<li>
				<FilaDeAjuste
					titulo={M.barra.nombres.mercancias}
					valor={M.compras.valorMercancias(mercanciasVivas.valor.length)}
					icono={Caja}
					destino="/mercancias"
				/>
			</li>
		</ul>
	{:else}
		<p>{M.compras.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p,
	ul {
		margin: 0;
	}

	li {
		min-width: 0;
	}
</style>
