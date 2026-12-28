<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { irAtras } from '$lib/navegacion/volver';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import ConfirmarEliminacion from '$lib/componentes/ConfirmarEliminacion.svelte';
	import ContactoDeCliente from '$lib/componentes/ContactoDeCliente.svelte';
	import FilaDeAccion from '$lib/componentes/FilaDeAccion.svelte';
	import LineasDePedido from '$lib/componentes/LineasDePedido.svelte';
	import PrecioDestacado from '$lib/componentes/PrecioDestacado.svelte';
	import RenglonDeImporte from '$lib/componentes/RenglonDeImporte.svelte';
	import SeccionDeFicha from '$lib/componentes/SeccionDeFicha.svelte';
	import CirculoCheque from '$lib/componentes/iconos/CirculoCheque.svelte';
	import Compartir from '$lib/componentes/iconos/Compartir.svelte';
	import Lapiz from '$lib/componentes/iconos/Lapiz.svelte';
	import Mas from '$lib/componentes/iconos/Mas.svelte';
	import Personas from '$lib/componentes/iconos/Personas.svelte';
	import Reloj from '$lib/componentes/iconos/Reloj.svelte';
	import {
		eliminarPedido,
		entregarPedido,
		listarClientes,
		listarLineasDePedido,
		obtenerAjustes,
		obtenerPedido,
		paisDeCliente,
		repetirPedido,
		volverAPendiente
	} from '$lib/datos/consultas';
	import type { Ajustes, Cliente, LineaDePedido, Pedido } from '$lib/datos/db';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import {
		cobradoCentavos,
		gananciaDePedidoCc,
		saldoCentavos,
		sobraCentavos,
		totalACobrarCentavos
	} from '$lib/dominio/pedidos';
	import { nombreDeLinea } from '$lib/dominio/presentaciones';
	import { compartirTexto } from '$lib/interfaz/compartir';
	import { textoDeEntregaConLugar, textoDeEntregaLarga } from '$lib/interfaz/entrega';
	import { cuandoSeEntrega } from '$lib/interfaz/fechas';
	import { M } from '$lib/mensajes/ui';
	import { cierraElPedido, festejar } from '$lib/miga/festejo.svelte';
	import { sonido } from '$lib/sonido/sonido';

	let pedido = $state<Pedido>();
	let cliente = $state<Cliente>();
	let lineas = $state<LineaDePedido[]>([]);
	let ajustes = $state<Ajustes>();
	let moneda = $derived(ajustes?.moneda);
	let noEncontrado = $state(false);
	let compartiendo = $state(false);
	let repitiendo = $state(false);
	let cambiandoEstado = $state(false);
	let preguntandoCobro = $state(false);
	let referenciaEntregado = $state<HTMLButtonElement>();
	let referenciaPregunta = $state<HTMLParagraphElement>();
	let referenciaTitulo = $state<HTMLHeadingElement>();
	const ahora = Date.now();
	let pedidoId = $derived(page.params.id ?? '');

	let total = $derived(totalACobrarCentavos(lineas, pedido?.envioCentavos ?? 0));
	let cobrado = $derived(pedido ? cobradoCentavos(pedido.pagos) : 0);
	let saldo = $derived(saldoCentavos(total, cobrado));
	let sobra = $derived(sobraCentavos(total, cobrado));
	let paraGanancia = $derived(
		lineas.map((linea) => ({
			cantidad: linea.cantidad,
			precioUnitarioCentavos: linea.precioUnitarioCentavos,
			costoUnitarioCc: linea.costoUnitarioCc
		}))
	);
	let gananciaCc = $derived(gananciaDePedidoCc(paraGanancia));
	let sinCosto = $derived(paraGanancia.filter((linea) => linea.costoUnitarioCc === null).length);
	let entregaLarga = $derived(pedido ? textoDeEntregaLarga(pedido) : '');
	let entregaTexto = $derived(pedido ? textoDeEntregaConLugar(pedido, ahora) : '');
	let presupuesto = $derived(
		pedido && ajustes
			? M.pedidos.presupuesto(
					{
						nombreCliente: cliente?.nombre ?? null,
						nombreNegocio: ajustes.negocio?.nombre,
						comoPagar: ajustes.negocio?.comoPagar,
						entrega: entregaLarga,
						lugar: pedido.lugarEntrega,
						envioCentavos: pedido.envioCentavos,
						lineas: lineas.map((linea) => ({
							nombre: nombreDeLinea(linea),
							cantidad: linea.cantidad,
							precioUnitarioCentavos: linea.precioUnitarioCentavos
						})),
						totalCentavos: total,
						pagadoCentavos: cobrado,
						saldoCentavos: saldo
					},
					ajustes.moneda
				)
			: ''
	);
	async function cargar() {
		if (!pedidoId) {
			noEncontrado = true;
			await tick();
			enfocarLlegada();
			return;
		}
		ajustes = await obtenerAjustes();
		const encontrado = await obtenerPedido(undefined, pedidoId);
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
		cliente = clientesNuevos.find((item) => item.id === encontrado.clienteId);
		lineas = lineasNuevas;
		await tick();
		enfocarLlegada();
	}

	async function recargarPedido() {
		const encontrado = await obtenerPedido(undefined, pedidoId);
		if (!encontrado) {
			noEncontrado = true;
			return;
		}
		pedido = encontrado;
		const clientesNuevos = await listarClientes();
		cliente = clientesNuevos.find((item) => item.id === encontrado.clienteId);
	}

	async function compartir() {
		if (compartiendo || !presupuesto) return;
		compartiendo = true;
		try {
			const resultado = await compartirTexto(presupuesto);
			if (resultado === 'copiado' || resultado === 'compartido') sonido.reproducir('compartido');
			if (resultado === 'fallo') {
				avisar(M.pedidos.errorCompartir, 'error');
				sonido.reproducir('error');
			} else if (resultado === 'copiado') avisar(M.pedidos.presupuestoCopiado);
		} finally {
			compartiendo = false;
		}
	}

	async function repetir() {
		if (repitiendo || !pedido) return;
		repitiendo = true;
		let resultado: Awaited<ReturnType<typeof repetirPedido>>;
		try {
			resultado = await repetirPedido(undefined, pedidoId);
		} catch {
			avisar(M.pedidos.errorRepetir, 'error');
			sonido.reproducir('error');
			return;
		} finally {
			repitiendo = false;
		}
		sonido.reproducir('duplicado');
		avisar(
			resultado.omitidas.length === 0
				? M.pedidos.repetido
				: M.pedidos.repetidoSin(resultado.omitidas)
		);
		await goto(resolve(`/pedidos/${resultado.id}` as '/'));
	}

	async function pedirEntrega() {
		if (cambiandoEstado) return;
		if (saldo > 0) {
			preguntandoCobro = true;
			sonido.reproducir('pregunta');
			await tick();
			referenciaPregunta?.focus();
			return;
		}
		await entregarCon(false);
	}

	async function entregarCon(cobrado: boolean) {
		if (cambiandoEstado) return;
		cambiandoEstado = true;
		try {
			const saldoAntes = saldo;
			const fecha = Date.now();
			const { siguiente } = await entregarPedido(undefined, pedidoId, fecha, cobrado);
			preguntandoCobro = false;
			const importe =
				cobrado && saldoAntes > 0
					? formatear(saldoAntes, moneda!)
					: !cobrado && saldo > 0
						? formatear(saldo, moneda!)
						: '';
			const cuando = siguiente ? cuandoSeEntrega(siguiente.fechaEntrega, fecha) : null;
			avisar(
				M.pedidos.avisoDeEntrega({
					cobrado,
					importe,
					siguiente: cuando
						? M.pedidos.siguienteDe(cuando.momento, cuando.dia, siguiente!.omitidas)
						: ''
				})
			);
			await recargarPedido();
			const festejoConSonido = cierraElPedido(pedido!.estado, saldo) && festejar();
			if (!festejoConSonido) sonido.reproducir('entregado');
			cambiandoEstado = false;
			await tick();
			referenciaTitulo?.focus();
		} finally {
			cambiandoEstado = false;
		}
	}

	async function cancelarPregunta() {
		preguntandoCobro = false;
		sonido.reproducir('cancelar');
		await tick();
		referenciaEntregado?.focus();
	}

	// Con la pregunta abierta, el atrás del teléfono la cierra sin entregar,
	// igual que volver al botón Entregado.
	$effect(() => {
		if (!preguntandoCobro) return;
		function alVolver(evento: Event) {
			evento.preventDefault();
			void cancelarPregunta();
		}
		window.addEventListener('volveratras', alVolver);
		return () => window.removeEventListener('volveratras', alVolver);
	});

	async function pendiente() {
		if (cambiandoEstado) return;
		cambiandoEstado = true;
		try {
			await volverAPendiente(undefined, pedidoId);
			await recargarPedido();
			avisar(M.pedidos.pedidoPendiente);
			sonido.reproducir('guardado');
			cambiandoEstado = false;
			await tick();
			referenciaTitulo?.focus();
		} finally {
			cambiandoEstado = false;
		}
	}

	async function eliminar() {
		await eliminarPedido(undefined, pedidoId);
		sonido.reproducir('eliminado');
		await irAtras('/pedidos', M.barra.nombres.pedidos);
	}

	onMount(cargar);
</script>

<svelte:head
	><title
		>{pedido
			? M.pedidos.tituloDe(cliente?.nombre ?? null)
			: noEncontrado
				? M.pedidos.noEncontradoTitulo
				: M.pedidos.detalleTituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	<BotonVolver destino="/pedidos" seccion={M.barra.nombres.pedidos} />
	{#if noEncontrado}
		<h1 tabindex="-1">{M.pedidos.noEncontradoTitulo}</h1>
		<p>{M.pedidos.noEncontradoTexto}</p>
	{:else if pedido && moneda}
		<h1 bind:this={referenciaTitulo} tabindex="-1">
			{M.pedidos.tituloDe(cliente?.nombre ?? null)}
		</h1>
		<p>{entregaTexto}</p>
		{#if pedido.estado === 'pendiente' && pedido.repiteCada}
			<p>{M.pedidos.seRepiteCada(pedido.repiteCada)}</p>
		{/if}
		{#if lineas.length === 0}
			<p class="precio-destacado">{M.pedidos.faltaElegirProductos}</p>
		{:else}
			<PrecioDestacado etiqueta={M.pedidos.etiquetaTotal} importe={formatear(total, moneda)} />
		{/if}
		{#if lineas.length > 0}
			{#if saldo > 0}
				<p class="falta-cobrar">{M.pedidos.saldo(formatear(saldo, moneda))}</p>
			{:else if sobra > 0}
				<p>{M.pedidos.cobradoConSobra(formatear(sobra, moneda))}</p>
			{:else}
				<p>{M.pedidos.cobradoTodo}</p>
			{/if}
		{/if}
		{#if lineas.length === 0}
			<a
				class="boton-principal"
				href={resolve(`/pedidos/${pedidoId}/productos` as '/')}
				onclick={() => sonido.reproducir('abrir')}>{M.pedidos.botonElegirProductos}</a
			>
		{:else if pedido.estado === 'pendiente'}
			<div class="accion">
				{#if preguntandoCobro}
					<p bind:this={referenciaPregunta} class="pregunta" tabindex="-1">
						{M.pedidos.preguntaCobro(formatear(saldo, moneda))}
					</p>
					<div class="fila-de-botones">
						<button
							type="button"
							class="boton-principal"
							disabled={cambiandoEstado ? true : undefined}
							onclick={() => entregarCon(true)}>{M.pedidos.botonSiCobrado}</button
						>
						<button
							type="button"
							class="boton-secundario"
							disabled={cambiandoEstado ? true : undefined}
							onclick={() => entregarCon(false)}>{M.pedidos.botonTodaviaNo}</button
						>
					</div>
				{:else}
					<button
						bind:this={referenciaEntregado}
						type="button"
						class="boton-principal"
						disabled={cambiandoEstado ? true : undefined}
						onclick={pedirEntrega}
						><CirculoCheque tamano="1.25em" />{M.pedidos.botonEntregado}</button
					>
				{/if}
			</div>
		{:else if saldo > 0}
			<a
				class="boton-principal"
				href={resolve(`/pedidos/${pedidoId}/cobros` as '/')}
				onclick={() => sonido.reproducir('abrir')}>{M.pedidos.botonRegistrarCobro}</a
			>
		{/if}
		<SeccionDeFicha
			titulo={M.pedidos.lineasTitulo}
			identificador="lineas-de-la-ficha"
			destinoDeEditar={lineas.length > 0 ? `/pedidos/${pedidoId}/productos` : undefined}
			etiquetaDeEditar={lineas.length > 0 ? M.pedidos.botonEditarProductos : undefined}
		>
			<LineasDePedido {lineas} {moneda} sinTitulo soloLectura />
		</SeccionDeFicha>
		{#if pedido.notas !== ''}
			<p>{M.pedidos.notas(pedido.notas)}</p>
		{/if}
		<section aria-labelledby="cuentas-del-pedido">
			<h2 id="cuentas-del-pedido">{M.pedidos.cuentasTitulo}</h2>
			<div class="renglones">
				<RenglonDeImporte
					etiqueta={M.fichaDePedido.etiquetaCobrado}
					importe={formatear(cobrado, moneda)}
					texto={M.pedidos.cobrado(formatear(cobrado, moneda))}
				/>
				{#if pedido.envioCentavos > 0}
					<RenglonDeImporte
						etiqueta={M.fichaDePedido.etiquetaEnvio}
						importe={formatear(pedido.envioCentavos, moneda)}
						texto={M.pedidos.envio(formatear(pedido.envioCentavos, moneda))}
					/>
				{/if}
				<RenglonDeImporte
					etiqueta={M.fichaDePedido.etiquetaGanancia}
					importe={formatear(aCentavos(gananciaCc), moneda)}
					texto={M.pedidos.ganancia(formatear(aCentavos(gananciaCc), moneda))}
					destacado
				/>
				{#if sinCosto > 0}
					<p class="sin-costo">{M.ventas.sinCosto(sinCosto)}</p>
				{/if}
			</div>
			{#if pedido.estado === 'pendiente' && lineas.length > 0 && saldo > 0}
				<a
					class="boton-secundario"
					href={resolve(`/pedidos/${pedidoId}/cobros` as '/')}
					onclick={() => sonido.reproducir('abrir')}>{M.pedidos.botonRegistrarCobro}</a
				>
			{:else if saldo === 0 && pedido.pagos.length > 0}
				<a
					class="boton-secundario"
					href={resolve(`/pedidos/${pedidoId}/cobros` as '/')}
					onclick={() => sonido.reproducir('abrir')}>{M.pedidos.botonVerPagos}</a
				>
			{/if}
		</section>
		<section class="acciones" aria-labelledby="acciones-del-pedido">
			<h2 id="acciones-del-pedido">{M.pedidos.accionesTitulo}</h2>
			<div class="bloque">
				{#if pedido.clienteId}
					<FilaDeAccion
						texto={M.pedidos.botonVerCliente}
						icono={Personas}
						href={resolve(`/clientes/${pedido.clienteId}` as '/recetas')}
						abre
						onclick={() => sonido.reproducir('abrir')}
					/>
					{#if cliente && ajustes}
						<ContactoDeCliente
							telefono={cliente.telefono}
							pais={paisDeCliente(cliente, ajustes)}
							texto={lineas.length > 0 ? presupuesto : undefined}
							etiquetaWhatsApp={lineas.length > 0
								? M.clientes.botonMandarPorWhatsApp
								: M.clientes.botonEscribirWhatsApp}
							enBloque={false}
						/>
					{/if}
				{/if}
				<FilaDeAccion
					texto={M.pedidos.botonCompartir}
					icono={Compartir}
					ocupado={compartiendo}
					onclick={compartir}
				/>
				<FilaDeAccion
					texto={M.pedidos.botonRepetir}
					icono={Mas}
					ocupado={repitiendo}
					onclick={repetir}
				/>
				<FilaDeAccion
					texto={M.pedidos.botonEditarDatos}
					icono={Lapiz}
					href={resolve(`/pedidos/${pedidoId}/editar` as '/')}
					abre
					onclick={() => sonido.reproducir('abrir')}
				/>
				{#if pedido.estado === 'entregado'}
					<FilaDeAccion
						texto={M.pedidos.botonPendiente}
						icono={Reloj}
						ocupado={cambiandoEstado}
						onclick={pendiente}
					/>
				{/if}
			</div>
			<ConfirmarEliminacion
				etiqueta={M.pedidos.eliminarEtiqueta}
				pregunta={M.pedidos.eliminarPregunta}
				onEliminar={eliminar}
			/>
		</section>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
	section,
	.accion {
		display: grid;
		gap: 0.75rem;
	}

	.acciones :global(.eliminar) {
		margin-top: 0.75rem;
	}

	.renglones {
		display: grid;
		gap: 0.55rem;
	}

	.falta-cobrar {
		font-weight: 600;
	}

	.sin-costo {
		color: var(--color-text-secondary);
	}

	.precio-destacado {
		margin: 0;
		color: var(--color-accent-warm);
		font-size: 1.65rem;
		font-weight: 700;
	}
</style>
