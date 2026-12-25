<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import AgregarAlPedido, {
		type ProductoParaPedido
	} from '$lib/componentes/AgregarAlPedido.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import {
		listarMercanciasConCosto,
		listarRecetasConPrecio,
		obtenerAjustes,
		registrarVenta,
		seVende
	} from '$lib/datos/consultas';
	import { formatear } from '$lib/dominio/dinero';
	import type { Moneda, PresentacionDeLinea } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let recetas = $state<ProductoParaPedido[]>([]);
	let mercancias = $state<ProductoParaPedido[]>([]);
	let moneda = $state<Moneda>();
	let ultimoId = $state<string | null>(null);

	onMount(async () => {
		const [ajustes, recetasNuevas, mercanciasNuevas] = await Promise.all([
			obtenerAjustes(),
			listarRecetasConPrecio(),
			listarMercanciasConCosto()
		]);
		moneda = ajustes.moneda;
		recetas = recetasNuevas.filter(seVende).map((receta) => ({
			id: receta.id,
			nombre: receta.nombre,
			precioSugeridoCentavos: receta.precioPiezaCentavos,
			presentaciones: receta.presentaciones
		}));
		mercancias = mercanciasNuevas.map((mercancia) => ({
			id: mercancia.id,
			nombre: mercancia.nombre,
			precioSugeridoCentavos: mercancia.precioVentaCentavos
		}));
	});

	async function anotar(
		tipo: 'receta' | 'mercancia',
		refId: string,
		cantidad: number,
		precioCentavos?: number,
		presentacion?: PresentacionDeLinea
	) {
		const venta = await registrarVenta(
			undefined,
			{
				tipo,
				refId,
				cantidad,
				precioUnitarioCentavos: precioCentavos,
				...(presentacion ? { presentacion } : {})
			},
			Date.now()
		);
		ultimoId = venta.id;
		if (moneda)
			avisar(
				M.pedidos.ventaAnotada(cantidad, venta.nombre, formatear(venta.totalCentavos, moneda))
			);
		sonido.reproducir('cobro');
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.pedidos.anotarVenta)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/" seccion={M.barra.nombres.inicio} />
	<h1 tabindex="-1">{M.pedidos.anotarVenta}</h1>
	{#if moneda}
		<AgregarAlPedido
			{recetas}
			{mercancias}
			{moneda}
			titulo=""
			textoBoton={M.pedidos.anotarVenta}
			alAgregar={anotar}
			alFallar={() => sonido.reproducir('error')}
		/>
		{#if ultimoId}
			<a
				class="boton-secundario"
				href={resolve(`/pedidos/${ultimoId}` as '/')}
				onclick={() => sonido.reproducir('abrir')}>{M.pedidos.verVentaAnotada}</a
			>
		{/if}
	{:else}
		<p>{M.pedidos.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
