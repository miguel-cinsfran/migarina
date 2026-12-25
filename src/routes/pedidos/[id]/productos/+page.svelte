<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import AgregarAlPedido, {
		type ProductoParaPedido
	} from '$lib/componentes/AgregarAlPedido.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import LineasDePedido from '$lib/componentes/LineasDePedido.svelte';
	import {
		agregarLineaDePedido,
		cambiarLineaDePedido,
		eliminarLineaDePedido,
		listarClientes,
		listarLineasDePedido,
		listarMercanciasConCosto,
		listarRecetasConPrecio,
		obtenerAjustes,
		obtenerPedido,
		seVende
	} from '$lib/datos/consultas';
	import type { LineaDePedido, Pedido } from '$lib/datos/db';
	import { formatear } from '$lib/dominio/dinero';
	import { totalACobrarCentavos } from '$lib/dominio/pedidos';
	import { nombreDeLinea } from '$lib/dominio/presentaciones';
	import type { Moneda, PresentacionDeLinea } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let pedido = $state<Pedido>();
	let nombreCliente = $state<string | null>(null);
	let lineas = $state<LineaDePedido[]>([]);
	let recetas = $state<ProductoParaPedido[]>([]);
	let mercancias = $state<ProductoParaPedido[]>([]);
	let moneda = $state<Moneda>();
	let noEncontrado = $state(false);
	let pedidoId = $derived(page.params.id ?? '');
	let total = $derived(totalACobrarCentavos(lineas, pedido?.envioCentavos ?? 0));

	async function cargar() {
		const encontrado = pedidoId ? await obtenerPedido(undefined, pedidoId) : undefined;
		if (!encontrado) {
			noEncontrado = true;
		} else {
			const [ajustes, clientes, lineasNuevas, recetasNuevas, mercanciasNuevas] = await Promise.all([
				obtenerAjustes(),
				listarClientes(),
				listarLineasDePedido(undefined, pedidoId),
				listarRecetasConPrecio(),
				listarMercanciasConCosto()
			]);
			moneda = ajustes.moneda;
			pedido = encontrado;
			nombreCliente =
				clientes.find((cliente) => cliente.id === encontrado.clienteId)?.nombre ?? null;
			lineas = lineasNuevas;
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
		}
		await tick();
		enfocarLlegada();
	}

	async function recargarLineas() {
		lineas = await listarLineasDePedido(undefined, pedidoId);
	}

	async function cambiarLinea(id: string, cantidad: number, precioCentavos: number) {
		await cambiarLineaDePedido(undefined, id, {
			cantidad,
			precioUnitarioCentavos: precioCentavos
		});
		await recargarLineas();
		if (moneda) avisar(M.pedidos.cambiosGuardados(formatear(total, moneda)));
		sonido.reproducir('guardado');
	}

	async function quitarLinea(id: string) {
		const linea = lineas.find((item) => item.id === id);
		await eliminarLineaDePedido(undefined, id);
		await recargarLineas();
		if (moneda)
			avisar(M.pedidos.anuncioQuitada(linea ? nombreDeLinea(linea) : '', formatear(total, moneda)));
		sonido.reproducir('quitado');
	}

	async function agregar(
		tipo: 'receta' | 'mercancia',
		refId: string,
		cantidad: number,
		precioCentavos?: number,
		presentacion?: PresentacionDeLinea
	) {
		const { id, sumada } = await agregarLineaDePedido(undefined, pedidoId, {
			tipo,
			refId,
			cantidad,
			precioUnitarioCentavos: precioCentavos,
			...(presentacion ? { presentacion } : {})
		});
		await recargarLineas();
		const agregada = lineas.find((item) => item.id === id);
		if (moneda && agregada)
			avisar(
				(sumada ? M.pedidos.anuncioSumada : M.pedidos.anuncioAgregada)(
					agregada.cantidad,
					nombreDeLinea(agregada),
					formatear(total, moneda)
				)
			);
		sonido.reproducir('agregado');
	}

	onMount(cargar);
</script>

<svelte:head
	><title
		>{pedido
			? M.pedidos.tituloProductosDe(nombreCliente)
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
		<h1 tabindex="-1">{M.pedidos.tituloProductosDe(nombreCliente)}</h1>
		<LineasDePedido
			{lineas}
			{moneda}
			alCambiar={cambiarLinea}
			alQuitar={quitarLinea}
			alFallar={() => sonido.reproducir('error')}
		/>
		<AgregarAlPedido
			{recetas}
			{mercancias}
			{moneda}
			alAgregar={agregar}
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
