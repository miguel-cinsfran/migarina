<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDePedido, {
		type DatosDePedidoNuevo
	} from '$lib/componentes/FormularioDePedido.svelte';
	import {
		actualizarPedido,
		crearCliente,
		listarClientes,
		obtenerAjustes,
		obtenerPedido
	} from '$lib/datos/consultas';
	import type { Cliente, Pedido } from '$lib/datos/db';
	import type { Moneda } from '$lib/dominio/tipos';
	import { irAtras } from '$lib/navegacion/volver';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let pedido = $state<Pedido>();
	let clientes = $state<Cliente[]>([]);
	let moneda = $state<Moneda>();
	let noEncontrado = $state(false);
	let pedidoId = $derived(page.params.id ?? '');
	let nombreCliente = $derived(
		clientes.find((cliente) => cliente.id === pedido?.clienteId)?.nombre ?? null
	);

	async function cargar() {
		const encontrado = pedidoId ? await obtenerPedido(undefined, pedidoId) : undefined;
		if (!encontrado) {
			noEncontrado = true;
		} else {
			const [ajustes, clientesNuevos] = await Promise.all([obtenerAjustes(), listarClientes()]);
			moneda = ajustes.moneda;
			clientes = clientesNuevos;
			pedido = encontrado;
		}
		await tick();
		enfocarLlegada();
	}

	async function guardar(datos: DatosDePedidoNuevo) {
		let clienteId: string | null = null;
		if (datos.cliente.tipo === 'existente') clienteId = datos.cliente.id;
		else if (datos.cliente.tipo === 'nuevo')
			clienteId = await crearCliente(undefined, {
				nombre: datos.cliente.nombre,
				telefono: datos.cliente.telefono
			});
		await actualizarPedido(undefined, pedidoId, {
			clienteId,
			fechaEntrega: datos.fechaEntrega,
			horaEntrega: datos.horaEntrega,
			lugarEntrega: datos.lugarEntrega,
			envioCentavos: datos.envioCentavos,
			notas: datos.notas,
			...(datos.repiteCada === undefined ? {} : { repiteCada: datos.repiteCada })
		});
		const [actualizado, clientesNuevos] = await Promise.all([
			obtenerPedido(undefined, pedidoId),
			listarClientes()
		]);
		if (actualizado) pedido = actualizado;
		clientes = clientesNuevos;
		const aviso = M.pedidos.pedidoGuardado;
		await irAtras(`/pedidos/${pedidoId}`, M.pedidos.tituloDe(nombreCliente));
		avisar(aviso);
		sonido.reproducir('guardado');
	}

	onMount(cargar);
</script>

<svelte:head
	><title
		>{pedido
			? M.pedidos.tituloDatosDe(nombreCliente)
			: noEncontrado
				? M.pedidos.noEncontradoTitulo
				: M.pedidos.detalleTituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrado}
		<BotonVolver destino="/pedidos" seccion={M.barra.nombres.pedidos} />
		<h1 tabindex="-1">{M.pedidos.noEncontradoTitulo}</h1>
		<p>{M.pedidos.noEncontradoTexto}</p>
	{:else if pedido && moneda}
		<BotonVolver destino={`/pedidos/${pedidoId}`} seccion={M.pedidos.tituloDe(nombreCliente)} />
		<h1 tabindex="-1">{M.pedidos.tituloDatosDe(nombreCliente)}</h1>
		<FormularioDePedido
			{clientes}
			{moneda}
			inicial={{
				clienteId: pedido.clienteId,
				fechaEntrega: pedido.fechaEntrega,
				horaEntrega: pedido.horaEntrega,
				lugarEntrega: pedido.lugarEntrega,
				envioCentavos: pedido.envioCentavos,
				notas: pedido.notas,
				repiteCada: pedido.repiteCada
			}}
			nombreAccesible={M.pedidos.tituloDatosDe(nombreCliente)}
			textoBoton={M.comun.botonGuardarCambios}
			onGuardado={guardar}
			alFallar={() => sonido.reproducir('error')}
		/>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
