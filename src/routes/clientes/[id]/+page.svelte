<script lang="ts">
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import ConfirmarEliminacion from '$lib/componentes/ConfirmarEliminacion.svelte';
	import ContactoDeCliente from '$lib/componentes/ContactoDeCliente.svelte';
	import ListaDePedidos from '$lib/componentes/ListaDePedidos.svelte';
	import Lapiz from '$lib/componentes/iconos/Lapiz.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import {
		eliminarCliente,
		listarClientes,
		listarPedidosDeCliente,
		obtenerAjustes,
		paisDeCliente
	} from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { formatear } from '$lib/dominio/dinero';
	import { pedidosPorCobrar } from '$lib/dominio/pedidos';
	import { irAtras } from '$lib/navegacion/volver';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	const clienteId = page.params.id ?? '';
	const clientesVivos = enVivo('clientes', listarClientes);
	const ajustes = enVivo('ajustes', obtenerAjustes);
	const pedidosVivos = enVivo(`pedidos-de-cliente-${clienteId}`, () =>
		listarPedidosDeCliente(undefined, clienteId)
	);

	let cliente = $derived(clientesVivos.valor?.find((item) => item.id === clienteId));
	let moneda = $derived(ajustes.valor?.moneda);
	let pais = $derived(cliente && ajustes.valor ? paisDeCliente(cliente, ajustes.valor) : 'MX');
	let pedidos = $derived(pedidosVivos.valor ?? []);
	let faltaCobrar = $derived(
		pedidosPorCobrar(pedidos).reduce((suma, pedido) => suma + pedido.saldoCentavos, 0)
	);
	let noEncontrado = $derived(clientesVivos.valor !== undefined && !cliente);
	let focoPuesto = false;

	$effect(() => {
		if (focoPuesto || (!noEncontrado && !(cliente && moneda))) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	async function verificarPedidos(): Promise<string | null> {
		const propios = await listarPedidosDeCliente(undefined, clienteId);
		if (propios.length === 0) return null;
		return M.clientes.eliminarBloqueo(cliente!.nombre, propios.length);
	}

	async function eliminar() {
		await eliminarCliente(undefined, clienteId);
		sonido.reproducir('eliminado');
		await irAtras('/clientes', M.clientes.titulo);
	}
</script>

<svelte:head><title>{cliente?.nombre ?? M.clientes.detalleTituloDefecto}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/clientes" seccion={M.clientes.titulo} />
	{#if noEncontrado}
		<h1 tabindex="-1">{M.clientes.noEncontradoTitulo}</h1>
		<p>{M.clientes.noEncontradoTexto}</p>
	{:else if cliente}
		<h1 tabindex="-1">{cliente.nombre}</h1>
		{#if cliente.telefono}
			<p>{M.clientes.telefonoDe(cliente.telefono)}</p>
			<ContactoDeCliente
				telefono={cliente.telefono}
				{pais}
				etiquetaWhatsApp={M.clientes.botonEscribirWhatsApp}
			/>
		{/if}
		{#if moneda && faltaCobrar > 0}
			<p>{M.clientes.faltaCobrar(formatear(faltaCobrar, moneda))}</p>
		{/if}
		<a
			class="boton-principal"
			href={resolve(`/pedidos/nuevo?cliente=${encodeURIComponent(clienteId)}` as '/pedidos/nuevo')}
			onclick={() => sonido.reproducir('abrir')}><Mas tamano="1.25em" />{M.pedidos.nuevoPedido}</a
		>
		{#if moneda}
			{#if pedidosVivos.valor}
				<ListaDePedidos
					titulo={M.clientes.pedidosTitulo}
					{pedidos}
					{moneda}
					vacio={M.clientes.sinPedidos}
					conCliente={false}
				/>
			{:else}
				<p>{M.pedidos.cargando}</p>
			{/if}
		{/if}
		<a
			class="boton-secundario"
			href={resolve(`/clientes/${clienteId}/editar` as '/recetas')}
			onclick={() => sonido.reproducir('abrir')}
			><Lapiz tamano="1.25em" />{M.clientes.botonEditarDatos}</a
		>
		<ConfirmarEliminacion
			etiqueta={M.clientes.eliminarEtiqueta}
			pregunta={M.clientes.eliminarPregunta(cliente.nombre)}
			onEliminar={eliminar}
			verificar={verificarPedidos}
		/>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
