<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDePedido, {
		type DatosDePedidoNuevo
	} from '$lib/componentes/FormularioDePedido.svelte';
	import { crearCliente, crearPedido, listarClientes, obtenerAjustes } from '$lib/datos/consultas';
	import type { Cliente } from '$lib/datos/db';
	import type { Moneda } from '$lib/dominio/tipos';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	let clientes = $state<Cliente[]>([]);
	let moneda = $state<Moneda | null>(null);
	let listo = $state(false);

	let clienteInicial = $derived.by(() => {
		const id = page.url.searchParams.get('cliente');
		return id !== null && clientes.some((cliente) => cliente.id === id) ? id : null;
	});

	onMount(async () => {
		const [ajustes, clientesNuevos] = await Promise.all([obtenerAjustes(), listarClientes()]);
		moneda = ajustes.moneda;
		clientes = clientesNuevos;
		listo = true;
	});

	async function guardar(datos: DatosDePedidoNuevo) {
		let clienteId: string | null = null;
		if (datos.cliente.tipo === 'existente') clienteId = datos.cliente.id;
		else if (datos.cliente.tipo === 'nuevo')
			clienteId = await crearCliente(undefined, {
				nombre: datos.cliente.nombre,
				telefono: datos.cliente.telefono
			});
		const id = await crearPedido(undefined, {
			clienteId,
			fechaEntrega: datos.fechaEntrega,
			horaEntrega: datos.horaEntrega,
			lugarEntrega: datos.lugarEntrega,
			envioCentavos: datos.envioCentavos,
			adelantoCentavos: datos.adelantoCentavos,
			notas: datos.notas,
			...(datos.repiteCada === undefined ? {} : { repiteCada: datos.repiteCada })
		});
		sonido.reproducir('guardado');
		await goto(resolve(`/pedidos/${id}/productos` as '/pedidos'));
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.pedidos.nuevoPedido)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/pedidos" seccion={M.barra.nombres.pedidos} />
	<h1 tabindex="-1">{M.pedidos.nuevoPedido}</h1>
	{#if listo && moneda}
		<FormularioDePedido
			{clientes}
			{moneda}
			conAdelanto
			inicial={{
				clienteId: clienteInicial,
				fechaEntrega: '',
				horaEntrega: '',
				lugarEntrega: '',
				envioCentavos: 0,
				adelantoCentavos: 0,
				notas: ''
			}}
			nombreAccesible={M.pedidos.nuevoPedido}
			textoBoton={M.pedidos.botonCrear}
			borrador="pedido-nuevo"
			onGuardado={guardar}
			alFallar={() => sonido.reproducir('error')}
		/>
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
