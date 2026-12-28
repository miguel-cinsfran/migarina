<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import RenglonDeImporte from '$lib/componentes/RenglonDeImporte.svelte';
	import { consultarVentasDelMes, obtenerAjustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import { mesLargo } from '$lib/interfaz/fechas';
	import { M } from '$lib/mensajes/ui';

	const mes = page.params.mes ?? '';
	const ahora = Date.now();
	const ajustes = enVivo('ajustes', obtenerAjustes);
	const ventas = enVivo(`ventas-mes-${mes}`, () => consultarVentasDelMes(undefined, mes));
	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let titulo = $derived(mesLargo(mes, ahora) || M.ventas.titulo);

	onMount(() => {
		void tick().then(() => enfocarLlegada());
	});
</script>

<svelte:head
	><title>{M.comun.tituloDe(ventas.valor === undefined ? M.ventas.cargando : titulo)}</title
	></svelte:head
>

<div class="pantalla">
	<BotonVolver destino="/ventas" seccion={M.ventas.titulo} />
	<h1 tabindex="-1">{titulo}</h1>
	{#if moneda && ventas.valor}
		{@const { resumen, productos } = ventas.valor}
		<RenglonDeImporte
			etiqueta={M.ventas.etiquetaVendido}
			importe={formatear(resumen.cobradoCentavos, moneda)}
			texto={M.ventas.vendido(formatear(resumen.cobradoCentavos, moneda))}
			destacado
			tono="neutro"
		/>
		<RenglonDeImporte
			etiqueta={M.ventas.etiquetaGanancia}
			importe={formatear(aCentavos(resumen.gananciaCc), moneda)}
			texto={M.ventas.ganancia(formatear(aCentavos(resumen.gananciaCc), moneda))}
			destacado
		/>
		<p>{M.ventas.pedidosEntregados(resumen.pedidos)}</p>
		{#if resumen.sinCosto > 0}
			<p>{M.ventas.sinCosto(resumen.sinCosto)}</p>
		{/if}
		<h2>{M.ventas.productosTitulo}</h2>
		<ul class="bloque">
			{#each productos as producto (producto.clave)}
				<li>
					<span class="texto-encima">
						{#if producto.sinCosto}
							{M.ventas.productoSinCosto(
								producto.cantidad,
								producto.nombre,
								formatear(producto.vendidoCentavos, moneda)
							)}
						{:else}
							{M.ventas.producto(
								producto.cantidad,
								producto.nombre,
								formatear(producto.vendidoCentavos, moneda),
								formatear(aCentavos(producto.gananciaCc), moneda)
							)}
						{/if}
					</span>
					<div class="visual" aria-hidden="true">
						<span class="nombre">{producto.cantidad} {producto.nombre}</span>
						<div class="datos">
							<RenglonDeImporte
								etiqueta={M.ventas.etiquetaVendido}
								importe={formatear(producto.vendidoCentavos, moneda)}
							/>
							{#if producto.sinCosto}
								<span class="secundario">{M.ventas.etiquetaSinCosto}</span>
							{:else}
								<RenglonDeImporte
									etiqueta={M.ventas.etiquetaGanancia}
									importe={formatear(aCentavos(producto.gananciaCc), moneda)}
								/>
							{/if}
						</div>
					</div>
				</li>
			{/each}
		</ul>
	{:else if ventas.valor === null}
		<p>{M.ventas.mesVacio}</p>
	{:else}
		<p>{M.ventas.cargando}</p>
	{/if}
</div>

<style>
	h1,
	h2,
	p {
		margin: 0;
	}

	li {
		position: relative;
		padding: 0.7rem 0.9rem;
		line-height: 1.45;
	}

	li > .texto-encima {
		z-index: 2;
	}

	.visual {
		display: grid;
		gap: 0.3rem;
	}

	.nombre {
		font-weight: 600;
	}

	.datos {
		display: grid;
		gap: 0.2rem;
	}

	.secundario {
		color: var(--color-text-secondary);
	}
</style>
