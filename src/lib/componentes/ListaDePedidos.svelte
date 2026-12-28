<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { rutaDeLlegadaPendiente } from '$lib/a11y/foco';
	import { formatear } from '$lib/dominio/dinero';
	import type { PedidoListado } from '$lib/datos/consultas';
	import type { Moneda } from '$lib/dominio/tipos';
	import { momentoALaVista, textoDeEntrega } from '$lib/interfaz/entrega';
	import { cuandoSeEntrega, fechaCorta } from '$lib/interfaz/fechas';
	import { M } from '$lib/mensajes/ui';
	import EstadoVacio from './EstadoVacio.svelte';
	import FilaDeLista from './FilaDeLista.svelte';

	let {
		titulo,
		pedidos,
		moneda,
		vacio,
		conCliente = true,
		sinTitulo = false,
		conMiga = true,
		ahora = Date.now()
	}: {
		titulo: string;
		pedidos: PedidoListado[];
		moneda: Moneda;
		vacio: string;
		conCliente?: boolean;
		sinTitulo?: boolean;
		conMiga?: boolean;
		ahora?: number;
	} = $props();

	const LOTE = 50;
	let tope = $state(LOTE);
	let lista = $state<HTMLUListElement>();

	onMount(() => {
		const llegada = rutaDeLlegadaPendiente();
		if (llegada === null) return;
		const indice = pedidos.findIndex((pedido) => `/pedidos/${pedido.id}` === llegada);
		if (indice >= LOTE) tope = Math.ceil((indice + 1) / LOTE) * LOTE;
	});

	async function mostrarMas() {
		const desde = tope;
		tope += LOTE;
		await tick();
		lista?.querySelectorAll<HTMLElement>('button[data-abre]')[desde]?.focus();
	}

	function cobro(pedido: PedidoListado): string {
		if (pedido.cantidadLineas === 0) return M.pedidos.faltaElegirProductos;
		const total = formatear(pedido.totalCentavos, moneda);
		if (pedido.totalCentavos === 0) return M.pedidos.totalSolo(total);
		const saldo = pedido.saldoCentavos > 0 ? formatear(pedido.saldoCentavos, moneda) : null;
		return M.pedidos.totalYCobro(total, saldo);
	}

	function detalle(pedido: PedidoListado): string {
		return M.pedidos.detalleDe(textoDeEntrega(pedido, ahora), cobro(pedido));
	}

	function ficha(pedido: PedidoListado): string {
		return M.pedidos.fichaDe(M.pedidos.nombreMostrado(pedido.nombreCliente), detalle(pedido));
	}

	function tituloFila(pedido: PedidoListado): string {
		if (conCliente) return M.pedidos.nombreMostrado(pedido.nombreCliente);
		if (pedido.estado === 'entregado')
			return M.pedidos.tituloEntregado(fechaCorta(pedido.entregadoEn ?? pedido.creadoEn, ahora));
		if (pedido.fechaEntrega === '') return M.pedidos.tituloSinFecha;
		return textoDeEntrega(pedido, ahora).slice(0, -1);
	}

	function detalleFila(pedido: PedidoListado): string | undefined {
		if (conCliente) {
			const momento = momentoALaVista(pedido, ahora);
			return pedido.cantidadLineas === 0
				? `${momento}. ${M.pedidos.faltaElegirProductos}`
				: momento;
		}
		return pedido.cantidadLineas === 0 ? M.pedidos.faltaElegirProductos : undefined;
	}

	function importeFila(pedido: PedidoListado): { valor: string; nota: string } | undefined {
		if (pedido.cantidadLineas === 0) return undefined;
		if (pedido.saldoCentavos > 0)
			return {
				valor: formatear(pedido.saldoCentavos, moneda),
				nota: M.filasDePedidos.faltaCobrar
			};
		const total = formatear(pedido.totalCentavos, moneda);
		if (pedido.totalCentavos === 0) return { valor: total, nota: M.filasDePedidos.total };
		return { valor: total, nota: M.filasDePedidos.cobrado };
	}

	function marcaDe(pedido: PedidoListado): { texto: string; tono: 'error' | 'aviso' } | undefined {
		if (!conCliente || pedido.estado !== 'pendiente' || pedido.fechaEntrega === '')
			return undefined;
		const momento = cuandoSeEntrega(pedido.fechaEntrega, ahora).momento;
		if (momento === 'atrasado') return { texto: M.pedidos.marcaAtrasado, tono: 'error' };
		if (momento === 'hoy') return { texto: M.pedidos.marcaHoy, tono: 'aviso' };
		return undefined;
	}
</script>

<section aria-label={titulo}>
	{#if !sinTitulo}
		<h2>{titulo}</h2>
	{/if}
	{#if pedidos.length === 0}
		<EstadoVacio texto={vacio} {conMiga} />
	{:else}
		<ul class="bloque" bind:this={lista}>
			{#each pedidos.slice(0, tope) as pedido (pedido.id)}
				<li>
					<FilaDeLista
						texto={tituloFila(pedido)}
						detalle={detalleFila(pedido)}
						importe={importeFila(pedido)}
						etiqueta={conCliente ? ficha(pedido) : detalle(pedido)}
						marca={marcaDe(pedido)}
						destino={`/pedidos/${pedido.id}`}
					/>
				</li>
			{/each}
		</ul>
		{#if tope < pedidos.length}
			<button type="button" class="boton-secundario" onclick={mostrarMas}
				>{M.comun.botonMostrarMas}</button
			>
		{/if}
	{/if}
</section>

<style>
	section {
		display: grid;
		gap: 0.75rem;
	}

	h2,
	ul {
		margin: 0;
	}

	li {
		padding: 0;
		line-height: 1.45;
	}
</style>
