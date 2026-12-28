<script lang="ts">
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import type { MercanciaConCosto } from '$lib/datos/consultas';
	import type { Moneda } from '$lib/dominio/tipos';
	import { textoDeGananciaCorta } from '$lib/mensajes/comun';
	import { M, textoDeGanancia } from '$lib/mensajes/ui';
	import EstadoVacio from './EstadoVacio.svelte';
	import FilaDeLista from './FilaDeLista.svelte';

	let {
		mercancias,
		moneda
	}: {
		mercancias: MercanciaConCosto[];
		moneda: Moneda;
	} = $props();

	function importe(centavos: number): string {
		return formatear(centavos, moneda);
	}

	function detalleDe(mercancia: MercanciaConCosto): string {
		return mercancia.gananciaCc !== null
			? textoDeGanancia(mercancia.precioVentaCentavos!, mercancia.gananciaCc, moneda)
			: '';
	}

	function detalleVisible(mercancia: MercanciaConCosto): string {
		return mercancia.gananciaCc !== null ? textoDeGananciaCorta(mercancia.gananciaCc, moneda) : '';
	}

	// La etiqueta conserva la frase entera: el nombre y el precio resaltado
	// solos no dicen cuánto costó ni cuánto se gana.
	function etiquetaDe(mercancia: MercanciaConCosto): string {
		const detalle = detalleDe(mercancia);
		return (
			M.mercancias.fichaDetalle(
				mercancia.nombre,
				mercancia.cantidad!,
				importe(mercancia.precioUnitarioCentavos!),
				importe(mercancia.gastosCentavos),
				importe(aCentavos(mercancia.costoUnitarioCc!)),
				importe(mercancia.precioVentaCentavos!)
			) + (detalle ? ' ' + detalle : '')
		);
	}
</script>

<section aria-labelledby="lista-de-mercancias">
	<h2 id="lista-de-mercancias">{M.mercancias.listaTitulo}</h2>
	{#if mercancias.length === 0}
		<EstadoVacio texto={M.mercancias.listaVacia} conMiga={false} />
	{:else}
		<ul class="bloque">
			{#each mercancias as mercancia (mercancia.id)}
				<li>
					{#if mercancia.cantidad === null}
						<FilaDeLista
							texto={mercancia.nombre}
							precio={mercancia.precioVentaCentavos !== null
								? importe(mercancia.precioVentaCentavos)
								: undefined}
							detalle={M.mercancias.sinComprasDetalle}
							etiqueta={mercancia.precioVentaCentavos === null
								? M.mercancias.fichaSinCompras(mercancia.nombre)
								: undefined}
							destino={`/mercancias/${mercancia.id}`}
						/>
					{:else}
						<FilaDeLista
							texto={mercancia.nombre}
							precio={importe(mercancia.precioVentaCentavos!)}
							detalle={detalleVisible(mercancia)}
							etiqueta={etiquetaDe(mercancia)}
							destino={`/mercancias/${mercancia.id}`}
						/>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	section {
		display: grid;
		gap: 0.75rem;
	}
	h2,
	ul {
		margin: 0;
	}
	li {
		padding: 0;
		line-height: 1.45;
	}
</style>
