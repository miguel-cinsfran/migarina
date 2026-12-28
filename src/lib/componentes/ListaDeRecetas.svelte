<script lang="ts">
	import type { RecetaConPrecio } from '$lib/datos/consultas';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import { dibujoDeNombre } from '$lib/dominio/dibujos';
	import { textoDeCantidad } from '$lib/dominio/recetario';
	import type { Moneda } from '$lib/dominio/tipos';
	import { textoDeGananciaCorta } from '$lib/mensajes/comun';
	import { M, textoDeGanancia } from '$lib/mensajes/ui';
	import EstadoVacio from './EstadoVacio.svelte';
	import FilaDeLista from './FilaDeLista.svelte';

	let {
		recetas,
		moneda
	}: {
		recetas: RecetaConPrecio[];
		moneda?: Moneda;
	} = $props();

	function filaConPrecio(receta: RecetaConPrecio, moneda: Moneda) {
		const precio = formatear(receta.precioPiezaCentavos!, moneda);
		const ganancia =
			receta.gananciaPiezaCc !== null
				? textoDeGanancia(receta.precioPiezaCentavos!, receta.gananciaPiezaCc, moneda)
				: '';
		const detalleLargo = M.recetas.detalleConPrecio(ganancia, receta.piezas);
		const rinde = M.recetas.rinde(receta.piezas);
		const gananciaCorta =
			receta.gananciaPiezaCc !== null ? textoDeGananciaCorta(receta.gananciaPiezaCc, moneda) : '';
		const detalle = gananciaCorta ? `${gananciaCorta} ${rinde}` : rinde;
		return {
			precio,
			detalle,
			etiqueta: M.recetas.fichaConPrecio(receta.nombre, precio, detalleLargo)
		};
	}

	function filaSoloDentro(receta: RecetaConPrecio, moneda?: Moneda) {
		const costo =
			moneda && receta.costoTandaConocidoCc != null
				? formatear(aCentavos(receta.costoTandaConocidoCc), moneda)
				: '';
		const rinde = receta.rinde ? textoDeCantidad(receta.rinde.cantidad, receta.rinde.unidad) : '';
		return {
			detalle:
				costo && receta.rinde
					? M.soloDentro.rinde(receta.rinde.cantidad, receta.rinde.unidad)
					: M.soloDentro.detalleLista(costo, rinde),
			importe: costo ? { valor: costo, nota: M.soloDentro.notaDeLista } : undefined,
			etiqueta: M.soloDentro.fichaLista(receta.nombre, costo, rinde)
		};
	}
</script>

<section aria-labelledby="lista-de-recetas">
	<h2 id="lista-de-recetas">{M.recetas.listaTitulo}</h2>
	{#if recetas.length === 0}
		<EstadoVacio texto={M.recetas.listaVacia} conMiga={false} />
	{:else}
		<ul class="bloque">
			{#each recetas as receta (receta.id)}
				{@const dibujo = receta.dibujo ?? dibujoDeNombre(receta.nombre)}
				<li>
					{#if receta.soloDentro}
						{@const fila = filaSoloDentro(receta, moneda)}
						<FilaDeLista
							texto={receta.nombre}
							detalle={fila.detalle}
							importe={fila.importe}
							etiqueta={fila.etiqueta}
							destino={`/recetas/${receta.id}`}
							{dibujo}
						/>
					{:else if receta.precioPiezaCentavos !== null && moneda}
						{@const conPrecio = filaConPrecio(receta, moneda)}
						<FilaDeLista
							texto={receta.nombre}
							precio={conPrecio.precio}
							detalle={conPrecio.detalle}
							etiqueta={conPrecio.etiqueta}
							destino={`/recetas/${receta.id}`}
							{dibujo}
						/>
					{:else}
						<FilaDeLista
							texto={receta.nombre}
							detalle={M.recetas.rinde(receta.piezas)}
							etiqueta={M.recetas.ficha(receta.nombre, receta.piezas)}
							destino={`/recetas/${receta.id}`}
							{dibujo}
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
