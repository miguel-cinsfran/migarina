<script lang="ts">
	import { resolve } from '$app/paths';
	import BuscadorDeLista from '$lib/componentes/BuscadorDeLista.svelte';
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import ListaDeRecetas from '$lib/componentes/ListaDeRecetas.svelte';
	import MigaDeSeccion from '$lib/componentes/MigaDeSeccion.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import Regalo from '$lib/componentes/iconos/Regalo.svelte';
	import { listarRecetasConPrecio, obtenerAjustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	const recetasVivas = enVivo('recetas', listarRecetasConPrecio);

	let recetas = $derived(recetasVivas.valor ?? []);
</script>

<svelte:head><title>{M.comun.tituloDe(M.barra.nombres.recetas)}</title></svelte:head>

<div class="pantalla">
	<h1 tabindex="-1">{M.barra.nombres.recetas}</h1>
	{#if recetasVivas.valor?.length === 0}
		<p>{M.recetas.descripcion}</p>
	{/if}
	<a
		class="boton-principal"
		href={resolve('/recetas/nueva')}
		onclick={() => sonido.reproducir('nuevo')}
		><Mas tamano="1.25em" />{M.recetas.formTituloAgregar}</a
	>
	<MigaDeSeccion seccion="recetas" />
	{#if recetasVivas.valor}
		<BuscadorDeLista
			elementos={recetas}
			nombreDe={(receta) => receta.nombre}
			etiqueta={M.busqueda.recetas.etiqueta}
			cantidad={M.busqueda.recetas.cantidad}
			sinResultados={M.busqueda.recetas.sinResultados}
			identificador="buscar-recetas"
		>
			{#snippet lista(filtrados)}
				<ListaDeRecetas recetas={filtrados} moneda={ajustes.valor?.moneda} />
			{/snippet}
		</BuscadorDeLista>
	{:else}
		<p>{M.recetas.cargando}</p>
	{/if}
	<section aria-labelledby="mas-recetas">
		<h2 id="mas-recetas">{M.recetas.masTitulo}</h2>
		<ul class="bloque">
			<li>
				<FilaDeAjuste
					titulo={M.decoraciones.titulo}
					valor={M.recetas.valorDecoraciones}
					icono={Regalo}
					destino="/decoraciones"
				/>
			</li>
		</ul>
	</section>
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
		gap: 0.75rem;
	}

	li {
		min-width: 0;
	}
</style>
