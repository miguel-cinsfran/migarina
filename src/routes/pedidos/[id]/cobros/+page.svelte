<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDePago from '$lib/componentes/FormularioDePago.svelte';
	import ListaEditable from '$lib/componentes/ListaEditable.svelte';
	import {
		cambiarPago,
		listarClientes,
		listarLineasDePedido,
		obtenerAjustes,
		obtenerPedido,
		quitarPago,
		registrarPago,
		type DatosDePago
	} from '$lib/datos/consultas';
	import type { LineaDePedido, Pedido } from '$lib/datos/db';
	import { formatear } from '$lib/dominio/dinero';
	import {
		cobradoCentavos,
		pagosRecientesPrimero,
		saldoCentavos,
		sobraCentavos,
		totalACobrarCentavos,
		type Pago
	} from '$lib/dominio/pedidos';
	import type { Moneda } from '$lib/dominio/tipos';
	import { fechaCorta } from '$lib/interfaz/fechas';
	import { M } from '$lib/mensajes/ui';
	import { cierraElPedido, festejar } from '$lib/miga/festejo.svelte';
	import { irAtras } from '$lib/navegacion/volver';
	import { sonido } from '$lib/sonido/sonido';

	let pedido = $state<Pedido>();
	let nombreCliente = $state<string | null>(null);
	let lineas = $state<LineaDePedido[]>([]);
	let moneda = $state<Moneda>();
	let noEncontrado = $state(false);
	let referenciaTitulo = $state<HTMLHeadingElement>();
	const ahora = Date.now();
	let pedidoId = $derived(page.params.id ?? '');
	let total = $derived(totalACobrarCentavos(lineas, pedido?.envioCentavos ?? 0));
	let cobrado = $derived(pedido ? cobradoCentavos(pedido.pagos) : 0);
	let saldo = $derived(saldoCentavos(total, cobrado));
	let sobra = $derived(sobraCentavos(total, cobrado));

	async function cargar() {
		if (!pedidoId) {
			noEncontrado = true;
			await tick();
			enfocarLlegada();
			return;
		}
		const [ajustes, encontrado] = await Promise.all([
			obtenerAjustes(),
			obtenerPedido(undefined, pedidoId)
		]);
		moneda = ajustes.moneda;
		if (!encontrado) {
			noEncontrado = true;
			await tick();
			enfocarLlegada();
			return;
		}
		pedido = encontrado;
		const [clientesNuevos, lineasNuevas] = await Promise.all([
			listarClientes(),
			listarLineasDePedido(undefined, pedidoId)
		]);
		nombreCliente =
			clientesNuevos.find((cliente) => cliente.id === encontrado.clienteId)?.nombre ?? null;
		lineas = lineasNuevas;
		await tick();
		enfocarLlegada();
	}

	async function recargar() {
		const encontrado = await obtenerPedido(undefined, pedidoId);
		if (!encontrado) {
			noEncontrado = true;
			return;
		}
		pedido = encontrado;
		const clientesNuevos = await listarClientes();
		nombreCliente =
			clientesNuevos.find((cliente) => cliente.id === encontrado.clienteId)?.nombre ?? null;
	}

	async function registrar(datos: DatosDePago) {
		await registrarPago(undefined, pedidoId, datos);
		await recargar();
		const festejoConSonido = cierraElPedido(pedido!.estado, saldo) && festejar();
		if (saldo > 0)
			avisar(
				M.pedidos.cobroRegistradoFalta(
					formatear(datos.montoCentavos, moneda!),
					formatear(saldo, moneda!)
				)
			);
		else avisar(M.pedidos.cobroRegistradoCobrado(formatear(datos.montoCentavos, moneda!)));
		if (!festejoConSonido) sonido.reproducir('cobro');
		await irAtras(`/pedidos/${pedidoId}`, M.pedidos.tituloDe(nombreCliente));
	}

	async function corregir(pago: Pago, datos: DatosDePago, cerrar: () => void) {
		await cambiarPago(undefined, pedidoId, pago.id, datos);
		await recargar();
		cerrar();
		avisar(
			saldo > 0 ? M.pedidos.pagoGuardado(formatear(saldo, moneda!)) : M.pedidos.pagoGuardadoCobrado
		);
		sonido.reproducir('guardado');
	}

	async function quitar(pago: Pago) {
		await quitarPago(undefined, pedidoId, pago.id);
		await recargar();
		avisar(
			saldo > 0 ? M.pedidos.pagoQuitado(formatear(saldo, moneda!)) : M.pedidos.pagoQuitadoCobrado
		);
		sonido.reproducir('quitado');
	}

	function alVacia() {
		referenciaTitulo?.focus();
	}

	function partesDe(pago: Pago) {
		return {
			texto: M.renglones.fecha(fechaCorta(pago.fecha, ahora)),
			importe: { valor: formatear(pago.montoCentavos, moneda!) }
		};
	}

	onMount(cargar);
</script>

<svelte:head
	><title
		>{pedido
			? M.pedidos.tituloCobrosDe(nombreCliente)
			: noEncontrado
				? M.pedidos.noEncontradoTitulo
				: M.pedidos.detalleTituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	<BotonVolver destino={`/pedidos/${pedidoId}`} seccion={M.pedidos.tituloDe(nombreCliente)} />
	{#if noEncontrado}
		<h1 tabindex="-1">{M.pedidos.noEncontradoTitulo}</h1>
		<p>{M.pedidos.noEncontradoTexto}</p>
	{:else if pedido && moneda}
		<h1 bind:this={referenciaTitulo} tabindex="-1">
			{M.pedidos.tituloCobrosDe(nombreCliente)}
		</h1>
		{#if lineas.length === 0}
			<p>{M.pedidos.faltaElegirProductos}</p>
		{:else if saldo > 0}
			<p>{M.pedidos.saldo(formatear(saldo, moneda))}</p>
		{:else if sobra > 0}
			<p>{M.pedidos.cobradoConSobra(formatear(sobra, moneda))}</p>
		{:else}
			<p>{M.pedidos.cobradoTodo}</p>
		{/if}
		{#if saldo > 0}
			<FormularioDePago
				{moneda}
				montoInicial={saldo}
				fechaInicial={ahora}
				identificador="pago-nuevo"
				nombreAccesible={M.pedidos.tituloCobrosDe(nombreCliente)}
				textoBoton={M.pedidos.botonGuardar}
				onGuardado={registrar}
				alFallar={() => sonido.reproducir('error')}
			/>
		{/if}
		<section aria-labelledby="pagos-del-pedido">
			<h2 id="pagos-del-pedido">{M.pedidos.pagosTitulo}</h2>
			{#if pedido.pagos.length === 0}
				<p>{M.pedidos.pagosVacio}</p>
			{/if}
			<ListaEditable
				elementos={pagosRecientesPrimero(pedido.pagos)}
				textoDe={(pago) =>
					M.pedidos.renglonPago(
						formatear(pago.montoCentavos, moneda!),
						fechaCorta(pago.fecha, ahora)
					)}
				{partesDe}
				nombreQuitar={(pago) =>
					M.pedidos.nombreQuitarPago(
						formatear(pago.montoCentavos, moneda!),
						fechaCorta(pago.fecha, ahora)
					)}
				pregunta={(pago) =>
					M.pedidos.preguntaQuitarPago(
						formatear(pago.montoCentavos, moneda!),
						fechaCorta(pago.fecha, ahora)
					)}
				alAbrir={(pago) => `pago-${pago.id}-monto`}
				alQuitar={quitar}
				{alVacia}
			>
				{#snippet formulario(pago, cancelar, cerrar)}
					<FormularioDePago
						moneda={moneda!}
						montoInicial={pago.montoCentavos}
						fechaInicial={pago.fecha}
						identificador={`pago-${pago.id}`}
						nombreAccesible={M.pedidos.renglonPago(
							formatear(pago.montoCentavos, moneda!),
							fechaCorta(pago.fecha, ahora)
						)}
						textoBoton={M.pedidos.botonGuardar}
						onGuardado={(datos) => corregir(pago, datos, cerrar)}
						alFallar={() => sonido.reproducir('error')}
					/>
					<button type="button" class="boton-secundario" onclick={cancelar}
						>{M.comun.botonCancelar}</button
					>
				{/snippet}
			</ListaEditable>
		</section>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}

	section {
		display: grid;
		gap: 0.75rem;
	}
</style>
