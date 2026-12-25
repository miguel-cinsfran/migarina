<script lang="ts">
	import { resolve } from '$app/paths';
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import MigaDeSeccion from '$lib/componentes/MigaDeSeccion.svelte';
	import CirculoCheque from '$lib/componentes/iconos/CirculoCheque.svelte';
	import Etiqueta from '$lib/componentes/iconos/Etiqueta.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import Monedas from '$lib/componentes/iconos/Monedas.svelte';
	import Olla from '$lib/componentes/iconos/Olla.svelte';
	import Personas from '$lib/componentes/iconos/Personas.svelte';
	import Reloj from '$lib/componentes/iconos/Reloj.svelte';
	import { listarPedidos, obtenerAjustes, prepararPedidosPendientes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { formatear } from '$lib/dominio/dinero';
	import { pedidosPorCobrar } from '$lib/dominio/pedidos';
	import { cuandoSeEntrega } from '$lib/interfaz/fechas';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	const pedidosVivos = enVivo('pedidos', listarPedidos);
	const prepararVivos = enVivo('preparar', prepararPedidosPendientes);
	const ahora = Date.now();

	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let pedidos = $derived(pedidosVivos.valor ?? []);

	let pendientes = $derived(pedidos.filter((pedido) => pedido.estado === 'pendiente'));
	let atrasados = $derived(
		pendientes.filter(
			(pedido) =>
				pedido.fechaEntrega !== '' &&
				cuandoSeEntrega(pedido.fechaEntrega, ahora).momento === 'atrasado'
		).length
	);
	let porCobrar = $derived(pedidosPorCobrar(pedidos));
	let porCobrarCentavos = $derived(
		porCobrar.reduce((suma, pedido) => suma + pedido.saldoCentavos, 0)
	);
	let entregados = $derived(pedidos.filter((pedido) => pedido.estado === 'entregado'));
	let primero = $derived(prepararVivos.valor?.[0]);
	let valorPreparar = $derived(
		primero
			? M.preparar.valorProximo(
					M.preparar.tituloDelDia(primero.dia, ahora),
					primero.productos.reduce((suma, producto) => suma + producto.cantidad, 0)
				)
			: prepararVivos.valor === undefined
				? ''
				: M.preparar.nada
	);
</script>

<svelte:head><title>{M.comun.tituloDe(M.barra.nombres.pedidos)}</title></svelte:head>

<div class="pantalla">
	<h1 tabindex="-1">{M.barra.nombres.pedidos}</h1>
	<a
		class="boton-principal"
		href={resolve('/pedidos/nuevo')}
		onclick={() => sonido.reproducir('nuevo')}><Mas tamano="1.25em" />{M.pedidos.nuevoPedido}</a
	>
	<MigaDeSeccion seccion="pedidos" />
	{#if moneda && pedidosVivos.valor}
		<ul class="bloque">
			<li>
				<FilaDeAjuste
					titulo={M.preparar.titulo}
					valor={valorPreparar}
					icono={Olla}
					destino="/pedidos/preparar"
				/>
			</li>
			<li>
				<FilaDeAjuste
					titulo={M.pedidos.pendientesTitulo}
					valor={M.pedidos.valorPendientes(pendientes.length, atrasados)}
					icono={Reloj}
					destino="/pedidos/pendientes"
				/>
			</li>
			<li>
				<FilaDeAjuste
					titulo={M.pedidos.porCobrarTitulo}
					valor={M.pedidos.valorPorCobrar(porCobrar.length, formatear(porCobrarCentavos, moneda))}
					icono={Monedas}
					destino="/pedidos/por-cobrar"
				/>
			</li>
			<li>
				<FilaDeAjuste
					titulo={M.pedidos.entregadosTitulo}
					valor={M.pedidos.valorEntregados(entregados.length)}
					icono={CirculoCheque}
					destino="/pedidos/entregados"
				/>
			</li>
			<li>
				<FilaDeAjuste
					titulo={M.pedidos.clientes}
					valor={M.pedidos.valorClientes}
					icono={Personas}
					destino="/clientes"
				/>
			</li>
			<li>
				<FilaDeAjuste
					titulo={M.listaDePrecios.titulo}
					valor={M.pedidos.valorPrecios}
					icono={Etiqueta}
					destino="/lista-de-precios"
				/>
			</li>
		</ul>
	{:else}
		<p>{M.pedidos.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p,
	ul {
		margin: 0;
	}

	li {
		min-width: 0;
	}
</style>
