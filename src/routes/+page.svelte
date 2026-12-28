<script lang="ts">
	import { resolve } from '$app/paths';
	import { actualizaciones } from '$lib/actualizacion/actualizaciones.svelte';
	import ListaDePedidos from '$lib/componentes/ListaDePedidos.svelte';
	import MigaDeSeccion from '$lib/componentes/MigaDeSeccion.svelte';
	import ResumenDeVentas from '$lib/componentes/ResumenDeVentas.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import Monedas from '$lib/componentes/iconos/Monedas.svelte';
	import { listarPedidos, obtenerAjustes, resumenDeVentasActual } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { pedidosPorCobrar } from '$lib/dominio/pedidos';
	import { cuandoSeEntrega } from '$lib/interfaz/fechas';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	const resumen = enVivo('resumen-ventas', () => resumenDeVentasActual(undefined, new Date()));
	const pedidosVivos = enVivo('pedidos', listarPedidos);
	const ahora = Date.now();

	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let semana = $derived(resumen.valor?.semana ?? null);
	let mes = $derived(resumen.valor?.mes ?? null);
	let pedidos = $derived(pedidosVivos.valor ?? []);

	let cercanas = $derived(
		pedidos.filter(
			(pedido) =>
				pedido.estado === 'pendiente' &&
				pedido.fechaEntrega !== '' &&
				['atrasado', 'hoy', 'manana'].includes(cuandoSeEntrega(pedido.fechaEntrega, ahora).momento)
		)
	);
	let porCobrar = $derived(pedidosPorCobrar(pedidos));
</script>

<svelte:head><title>{M.comun.tituloDe(M.barra.nombres.inicio)}</title></svelte:head>

<div class="pantalla">
	<h1 tabindex="-1">{M.barra.nombres.inicio}</h1>
	<div class="fila-de-botones">
		<a
			class="boton-principal"
			href={resolve('/pedidos/nuevo')}
			onclick={() => sonido.reproducir('nuevo')}><Mas tamano="1.25em" />{M.pedidos.nuevoPedido}</a
		>
		<a
			class="boton-secundario"
			href={resolve('/pedidos/venta')}
			onclick={() => sonido.reproducir('nuevo')}
			><Monedas tamano="1.25em" />{M.pedidos.anotarVenta}</a
		>
	</div>
	{#if actualizaciones.nueva}
		<a
			class="boton-secundario"
			href={resolve('/ajustes/actualizaciones')}
			onclick={() => sonido.reproducir('abrir')}
			>{M.actualizaciones.disponible(actualizaciones.nueva.version)}</a
		>
	{/if}
	<MigaDeSeccion seccion="inicio" />
	{#if moneda && semana && mes && pedidosVivos.valor}
		<ListaDePedidos
			titulo={M.inicio.entregasTitulo}
			pedidos={cercanas}
			{moneda}
			vacio={M.inicio.sinEntregas}
			conMiga={false}
			{ahora}
		/>
		{#if porCobrar.length > 0}
			<ListaDePedidos
				titulo={M.pedidos.porCobrarTitulo}
				pedidos={porCobrar.slice(0, 5)}
				{moneda}
				vacio={M.pedidos.sinEntregados}
				conMiga={false}
				{ahora}
			/>
			{#if porCobrar.length > 5}
				<a
					class="boton-secundario"
					href={resolve('/pedidos/por-cobrar')}
					onclick={() => sonido.reproducir('abrir')}>{M.inicio.verPorCobrar}</a
				>
			{/if}
		{/if}
		<ResumenDeVentas {semana} {mes} {moneda} />
	{:else}
		<p>{M.inicio.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
