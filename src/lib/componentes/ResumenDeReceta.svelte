<script lang="ts">
	import type { ResumenDeReceta as DatosDelResumen } from '$lib/datos/consultas';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import { faltantesDeCosto, type LineaParaFaltante } from '$lib/dominio/faltantes-de-costo';
	import type { Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import RenglonDeImporte from './RenglonDeImporte.svelte';

	let {
		resumen,
		moneda,
		lineas = [],
		vacia = false,
		soloDentro = false
	}: {
		resumen: DatosDelResumen;
		moneda: Moneda;
		lineas?: LineaParaFaltante[];
		vacia?: boolean;
		soloDentro?: boolean;
	} = $props();
	const avisoIncompleto = $derived(
		M.recetas.resumenIncompleto(faltantesDeCosto(lineas, resumen.faltantes))
	);
	const importe = (centavos: number) => formatear(centavos, moneda);
	const importeDeCc = (centavosCc: number) => importe(aCentavos(centavosCc));
	const extrasCc = $derived(resumen.gastosCc + resumen.decoracionesCc);
	const etiquetas = {
		ingredientes: M.recetas.resumenEtiquetaIngredientes,
		extras: M.recetas.resumenEtiquetaExtras,
		trabajo: M.recetas.resumenEtiquetaTrabajo,
		total: M.recetas.resumenEtiquetaTotal,
		porPieza: M.recetas.resumenEtiquetaPorPieza,
		docena: M.recetas.resumenEtiquetaDocena
	};
	const partes = $derived([
		{
			clave: 'ingredientes',
			etiqueta: etiquetas.ingredientes,
			importeCc: resumen.ingredientesCc,
			color: 'var(--color-accent)'
		},
		...(extrasCc > 0
			? [
					{
						clave: 'extras',
						etiqueta: etiquetas.extras,
						importeCc: extrasCc,
						color: 'var(--color-accent-warm)'
					}
				]
			: []),
		...(resumen.trabajoCc > 0
			? [
					{
						clave: 'trabajo',
						etiqueta: etiquetas.trabajo,
						importeCc: resumen.trabajoCc,
						color: 'var(--color-borde-fuerte)'
					}
				]
			: [])
	]);
	const conImporte = $derived(partes.filter((parte) => parte.importeCc > 0));
	const conBarra = $derived(conImporte.length >= 2);
</script>

<div>
	{#if vacia}
		<!-- Una receta sin ingredientes cuesta cero de verdad, pero mostrar un
		     precio de venta de cero se lee como un dato y no como un hueco. -->
		<p class="aviso">
			{soloDentro ? M.soloDentro.resumenVacio : M.recetas.resumenVacio}
		</p>
	{:else}
		{#if resumen.faltantes.length > 0}
			<p class="aviso">
				{avisoIncompleto}
			</p>
		{/if}
		{#if resumen.faltaTrabajoEnAjustes}
			<p class="aviso">
				{M.recetas.resumenFaltaTrabajo}
			</p>
		{/if}
		{#if conBarra}
			<div class="barra" aria-hidden="true">
				{#each conImporte as parte (parte.clave)}
					<span class="tramo" style:flex-grow={parte.importeCc} style:background={parte.color}
					></span>
				{/each}
			</div>
		{/if}
		{#each partes as parte (parte.clave)}
			<div class="con-cuadrado" style:--color-parte={parte.color}>
				{#if conBarra && parte.importeCc > 0}
					<span class="cuadrado" aria-hidden="true"></span>
				{/if}
				<RenglonDeImporte etiqueta={parte.etiqueta} importe={importeDeCc(parte.importeCc)} />
			</div>
		{/each}
		<div class="linea" aria-hidden="true"></div>
		<RenglonDeImporte
			etiqueta={etiquetas.total}
			importe={importeDeCc(resumen.totalCc)}
			destacado
			tono="neutro"
		/>
		{#if !soloDentro}
			{#if resumen.porPiezaCc === null}
				<p class="aviso">
					{M.recetas.resumenFaltaPiezas}
				</p>
			{:else}
				<RenglonDeImporte etiqueta={etiquetas.porPieza} importe={importeDeCc(resumen.porPiezaCc)} />
				{#if resumen.costoPiezaConocidoCc !== null}
					<RenglonDeImporte
						etiqueta={etiquetas.docena}
						importe={importe(resumen.precioDocenaCentavos!)}
					/>
				{/if}
				{#if resumen.trabajoCc > 0}
					<p class="secundario">
						{M.recetas.resumenAvisoGanancia}
					</p>
				{/if}
			{/if}
		{/if}
	{/if}
</div>

<style>
	div {
		display: grid;
		gap: 0.55rem;
	}
	p {
		margin: 0;
	}
	.aviso {
		color: var(--color-aviso);
	}
	.secundario {
		color: var(--color-text-secondary);
	}
	.linea {
		height: 1px;
		background: var(--color-borde);
	}
	.barra {
		display: flex;
		width: 100%;
		height: 0.75rem;
		gap: 2px;
		border-radius: var(--radio-control);
		background: var(--color-surface-alt);
		overflow: hidden;
	}
	.tramo {
		flex-basis: 0;
		min-width: 0;
		box-sizing: border-box;
	}
	:global(:root[data-tema='contraste']) .tramo {
		border: 1px solid var(--color-text-primary, currentColor);
	}
	.con-cuadrado {
		display: flex;
		align-items: flex-start;
		gap: 0.55rem;
	}
	.con-cuadrado :global(p) {
		flex: 1;
		min-width: 0;
	}
	.cuadrado {
		width: 0.75rem;
		height: 0.75rem;
		margin-top: 0.35rem;
		flex-shrink: 0;
		border-radius: 2px;
		background: var(--color-parte);
	}
</style>
