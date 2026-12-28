<script lang="ts">
	import { resolve } from '$app/paths';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import EstadoVacio from '$lib/componentes/EstadoVacio.svelte';
	import FilaDeLista from '$lib/componentes/FilaDeLista.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import { listarDecoraciones, obtenerAjustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { formatear } from '$lib/dominio/dinero';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	const decoracionesVivas = enVivo('decoraciones', listarDecoraciones);

	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let decoraciones = $derived(decoracionesVivas.valor ?? []);
</script>

<svelte:head><title>{M.comun.tituloDe(M.decoraciones.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/recetas" seccion={M.barra.nombres.recetas} />
	<h1 tabindex="-1">{M.decoraciones.titulo}</h1>
	{#if moneda && decoracionesVivas.valor && decoraciones.length === 0}
		<p>{M.decoraciones.descripcion}</p>
	{/if}
	<a
		class="boton-principal"
		href={resolve('/decoraciones/nueva')}
		onclick={() => sonido.reproducir('nuevo')}
		><Mas tamano="1.25em" />{M.decoraciones.botonAgregar}</a
	>
	{#if moneda && decoracionesVivas.valor}
		{#if decoraciones.length === 0}
			<EstadoVacio texto={M.decoraciones.listaVacia} />
		{:else}
			<ul class="bloque">
				{#each decoraciones as decoracion (decoracion.id)}
					<li>
						<FilaDeLista
							texto={decoracion.nombre}
							importe={{
								valor: formatear(decoracion.precioCentavos, moneda),
								nota: M.renglones.porPieza
							}}
							etiqueta={M.decoraciones.ficha(
								decoracion.nombre,
								formatear(decoracion.precioCentavos, moneda)
							)}
							destino={`/decoraciones/${decoracion.id}`}
						/>
					</li>
				{/each}
			</ul>
		{/if}
	{:else}
		<p>{M.decoraciones.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}

	li {
		padding: 0;
		line-height: 1.45;
	}
</style>
