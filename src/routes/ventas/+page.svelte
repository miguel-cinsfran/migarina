<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FilaDeMes from '$lib/componentes/FilaDeMes.svelte';
	import { consultarVentasPorMes, obtenerAjustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import { mesLargo } from '$lib/interfaz/fechas';
	import { M } from '$lib/mensajes/ui';

	const ahora = Date.now();
	const ajustes = enVivo('ajustes', obtenerAjustes);
	const ventas = enVivo('ventas-por-mes', consultarVentasPorMes);
	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let maximo = $derived(
		ventas.valor && ventas.valor.length > 1
			? Math.max(...ventas.valor.map((venta) => venta.cobradoCentavos))
			: 0
	);

	onMount(() => {
		void tick().then(() => enfocarLlegada());
	});
</script>

<svelte:head><title>{M.comun.tituloDe(M.ventas.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/" seccion={M.barra.nombres.inicio} />
	<h1 tabindex="-1">{M.ventas.titulo}</h1>
	{#if moneda && ventas.valor}
		{#if ventas.valor.length === 0}
			<p>{M.ventas.sinVentas}</p>
		{:else}
			<ul class="bloque">
				{#each ventas.valor as venta (venta.mes)}
					<li>
						<FilaDeMes
							titulo={mesLargo(venta.mes, ahora)}
							vendido={formatear(venta.cobradoCentavos, moneda)}
							ganancia={formatear(aCentavos(venta.gananciaCc), moneda)}
							destino={`/ventas/${venta.mes}`}
							proporcion={maximo > 0 ? venta.cobradoCentavos / maximo : undefined}
						/>
					</li>
				{/each}
			</ul>
		{/if}
	{:else}
		<p>{M.ventas.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p,
	ul {
		margin: 0;
	}
</style>
