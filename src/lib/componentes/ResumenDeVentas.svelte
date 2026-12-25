<script lang="ts">
	import { resolve } from '$app/paths';
	import type { ResumenDeVentasConRango } from '$lib/datos/consultas';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import type { Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import RenglonDeImporte from './RenglonDeImporte.svelte';

	let {
		semana,
		mes,
		moneda
	}: {
		semana: ResumenDeVentasConRango;
		mes: ResumenDeVentasConRango;
		moneda: Moneda;
	} = $props();

	const linea = (resumen: ResumenDeVentasConRango, texto: typeof M.pedidos.resumenSemana) =>
		texto(
			resumen.pedidos,
			formatear(resumen.cobradoCentavos, moneda),
			formatear(aCentavos(resumen.gananciaCc), moneda),
			resumen.sinCosto
		);
</script>

<section aria-label={M.pedidos.ventasTitulo}>
	<h2>{M.pedidos.ventasTitulo}</h2>
	{#if semana.pedidos === 0}
		<p>{M.pedidos.resumenSemanaVacio}</p>
	{:else}
		<div class="con-frase">
			<p class="texto-encima">{linea(semana, M.pedidos.resumenSemana)}</p>
			<div class="resumen" aria-hidden="true">
				<span class="titulo">{M.ventas.estaSemana}</span>
				<span class="pedidos">{M.ventas.pedidosEntregados(semana.pedidos)}</span>
				<RenglonDeImporte
					etiqueta={M.ventas.etiquetaVendido}
					importe={formatear(semana.cobradoCentavos, moneda)}
				/>
				<RenglonDeImporte
					etiqueta={M.ventas.etiquetaGanancia}
					importe={formatear(aCentavos(semana.gananciaCc), moneda)}
					destacado
				/>
				{#if semana.sinCosto > 0}
					<span class="secundario">{M.ventas.sinCosto(semana.sinCosto)}</span>
				{/if}
			</div>
		</div>
	{/if}
	{#if mes.pedidos === 0}
		<p>{M.pedidos.resumenMesVacio}</p>
	{:else}
		<div class="con-frase">
			<p class="texto-encima">{linea(mes, M.pedidos.resumenMes)}</p>
			<div class="resumen" aria-hidden="true">
				<span class="titulo">{M.ventas.esteMes}</span>
				<span class="pedidos">{M.ventas.pedidosEntregados(mes.pedidos)}</span>
				<RenglonDeImporte
					etiqueta={M.ventas.etiquetaVendido}
					importe={formatear(mes.cobradoCentavos, moneda)}
				/>
				<RenglonDeImporte
					etiqueta={M.ventas.etiquetaGanancia}
					importe={formatear(aCentavos(mes.gananciaCc), moneda)}
					destacado
				/>
				{#if mes.sinCosto > 0}
					<span class="secundario">{M.ventas.sinCosto(mes.sinCosto)}</span>
				{/if}
			</div>
		</div>
	{/if}
	<a class="boton-secundario" href={resolve('/ventas')} onclick={() => sonido.reproducir('abrir')}
		>{M.ventas.verVentasPorMes}</a
	>
</section>

<style>
	section {
		display: grid;
		gap: 0.55rem;
	}

	h2,
	p {
		margin: 0;
	}

	.con-frase {
		position: relative;
	}

	.con-frase > .texto-encima {
		z-index: 2;
	}

	.resumen {
		display: grid;
		gap: 0.35rem;
		padding: 0.85rem 0.9rem;
		border: 1px solid var(--color-borde);
		border-radius: var(--radio-tarjeta);
		background: var(--color-surface-raised);
	}

	.titulo {
		font-weight: 700;
	}

	.pedidos,
	.secundario {
		color: var(--color-text-secondary);
	}
</style>
