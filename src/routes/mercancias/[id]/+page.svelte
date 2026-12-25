<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada, hayLlegadaPendiente } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import ConfirmarEliminacion from '$lib/componentes/ConfirmarEliminacion.svelte';
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import FormularioDeCompra, {
		type DatosDelFormulario
	} from '$lib/componentes/FormularioDeCompra.svelte';
	import PrecioDestacado from '$lib/componentes/PrecioDestacado.svelte';
	import Carrito from '$lib/componentes/iconos/Carrito.svelte';
	import Etiqueta from '$lib/componentes/iconos/Etiqueta.svelte';
	import Lapiz from '$lib/componentes/iconos/Lapiz.svelte';
	import { db } from '$lib/datos/db';
	import {
		eliminarMercancia,
		listarComprasDeMercancia,
		listarMercanciasConCosto,
		obtenerAjustes,
		obtenerMercancia,
		registrarCompra,
		type CompraDeMercancia,
		type MercanciaConCosto
	} from '$lib/datos/consultas';
	import type { Mercancia } from '$lib/datos/db';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import type { Moneda } from '$lib/dominio/tipos';
	import { irAtras } from '$lib/navegacion/volver';
	import { M, textoDeGanancia } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let mercancia = $state<Mercancia>();
	let detalle = $state<MercanciaConCosto>();
	let compras = $state<CompraDeMercancia[]>([]);
	let moneda = $state<Moneda>();
	let noEncontrada = $state(false);
	let cargado = $state(false);
	let formularioAbierto = $state(false);
	let botonCompra = $state<HTMLButtonElement>();
	let mercanciaId = $derived(page.params.id ?? '');

	const ajustesVivos = enVivo('ajustes', obtenerAjustes);
	const mercanciasVivas = enVivo('mercancias', listarMercanciasConCosto);

	let enMemoria = $derived(mercanciasVivas.valor?.find((item) => item.id === mercanciaId));
	let nombre = $derived(mercancia?.nombre ?? enMemoria?.nombre);
	let resumen = $derived(detalle ?? enMemoria);
	let monedaMostrada = $derived(moneda ?? ajustesVivos.valor?.moneda);
	let valorPrecio = $derived(
		mercancia
			? mercancia.precioFijoCentavos !== undefined && monedaMostrada
				? M.comun.valorFilaPrecioFijo(formatear(mercancia.precioFijoCentavos, monedaMostrada))
				: M.comun.valorFilaConRecargo(mercancia.recargoPorciento)
			: ''
	);
	let focoPuesto = false;

	$effect(() => {
		if (focoPuesto || !(noEncontrada || (nombre && monedaMostrada))) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	$effect(() => {
		if (!cargado || !hayLlegadaPendiente()) return;
		void tick().then(() => enfocarLlegada());
	});

	async function cargar() {
		if (!mercanciaId) {
			noEncontrada = true;
			return;
		}
		const ajustes = await obtenerAjustes();
		moneda = ajustes.moneda;
		const encontrada = await obtenerMercancia(undefined, mercanciaId);
		if (!encontrada) {
			noEncontrada = true;
			return;
		}
		mercancia = encontrada;
		const [lista, comprasNuevas] = await Promise.all([
			listarMercanciasConCosto(),
			listarComprasDeMercancia(undefined, mercanciaId)
		]);
		detalle = lista.find((item) => item.id === mercanciaId);
		compras = comprasNuevas;
		cargado = true;
	}

	async function recargar() {
		const encontrada = await obtenerMercancia(undefined, mercanciaId);
		if (!encontrada) {
			noEncontrada = true;
			return;
		}
		mercancia = encontrada;
		const [lista, comprasNuevas] = await Promise.all([
			listarMercanciasConCosto(),
			listarComprasDeMercancia(undefined, mercanciaId)
		]);
		detalle = lista.find((item) => item.id === mercanciaId);
		compras = comprasNuevas;
	}

	async function guardarCompra(datos: DatosDelFormulario) {
		await registrarCompra(
			db,
			mercanciaId,
			datos.cantidad,
			datos.precioUnitarioCentavos,
			datos.gastos
		);
		await recargar();
		const actualizado = detalle!;
		const aviso = M.mercancias.anuncioGuardada(
			actualizado.nombre,
			formatear(aCentavos(actualizado.costoUnitarioCc!), moneda!),
			formatear(actualizado.precioVentaCentavos!, moneda!)
		);
		avisar(aviso);
		sonido.reproducir('guardado');
		await cerrarFormulario();
		return aviso;
	}

	async function abrirFormulario() {
		sonido.reproducir('abrir');
		const idCantidad = `compra-${mercanciaId}-cantidad`;
		formularioAbierto = true;
		await tick();
		document.getElementById(idCantidad)?.focus();
	}

	async function cerrarFormulario() {
		formularioAbierto = false;
		await tick();
		botonCompra?.focus();
	}

	async function eliminar() {
		await eliminarMercancia(undefined, mercanciaId);
		sonido.reproducir('eliminado');
		await irAtras('/mercancias', M.barra.nombres.mercancias);
	}

	onMount(cargar);
</script>

<svelte:head><title>{nombre ?? M.mercancias.detalleTituloDefecto}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/mercancias" seccion={M.barra.nombres.mercancias} />
	{#if noEncontrada}
		<h1 tabindex="-1">{M.mercancias.noEncontradaTitulo}</h1>
		<p>{M.mercancias.noEncontradaTexto}</p>
	{:else if nombre && monedaMostrada}
		<h1 tabindex="-1">{nombre}</h1>
		{#if resumen && resumen.cantidad !== null}
			<p>
				{M.mercancias.fichaDetalleSinNombre(
					resumen.cantidad,
					formatear(resumen.precioUnitarioCentavos!, monedaMostrada),
					formatear(resumen.gastosCentavos, monedaMostrada),
					formatear(aCentavos(resumen.costoUnitarioCc!), monedaMostrada)
				)}
			</p>
			<div class="precio-y-ganancia">
				<PrecioDestacado
					etiqueta={M.mercancias.etiquetaPrecioVenta}
					importe={formatear(resumen.precioVentaCentavos!, monedaMostrada)}
				/>
				{#if resumen.gananciaCc !== null}
					<p class="secundario cifra">
						{textoDeGanancia(resumen.precioVentaCentavos!, resumen.gananciaCc, monedaMostrada)}
					</p>
				{/if}
			</div>
		{:else if resumen && resumen.precioVentaCentavos !== null && monedaMostrada}
			<div class="precio-y-ganancia">
				<PrecioDestacado
					etiqueta={M.mercancias.etiquetaPrecioVenta}
					importe={formatear(resumen.precioVentaCentavos, monedaMostrada)}
				/>
			</div>
		{/if}
		{#if !formularioAbierto}
			<button
				bind:this={botonCompra}
				type="button"
				class="boton-principal"
				onclick={abrirFormulario}><Carrito tamano="1.25em" />{M.mercancias.anotarCompra}</button
			>
		{/if}
		{#if formularioAbierto}
			<FormularioDeCompra
				identificador={`compra-${mercanciaId}`}
				ocultarNombre
				nombreInicial={nombre}
				moneda={monedaMostrada}
				onGuardado={guardarCompra}
				onCancelado={() => {
					sonido.reproducir('cancelar');
					void cerrarFormulario();
				}}
				alFallar={() => sonido.reproducir('error')}
			/>
		{/if}
		{#if cargado}
			<ul class="bloque">
				<li>
					<FilaDeAjuste
						titulo={M.comun.etiquetaPrecioDeVenta}
						valor={valorPrecio}
						icono={Etiqueta}
						destino={`/mercancias/${mercanciaId}/precio`}
					/>
				</li>
				<li>
					<FilaDeAjuste
						titulo={M.mercancias.comprasTitulo}
						valor={M.mercancias.valorCompras(compras.length)}
						icono={Carrito}
						destino={`/mercancias/${mercanciaId}/compras`}
					/>
				</li>
			</ul>
		{/if}
		<a
			class="boton-secundario"
			href={resolve(`/mercancias/${mercanciaId}/editar` as '/recetas')}
			onclick={() => sonido.reproducir('abrir')}
			><Lapiz tamano="1.25em" />{M.mercancias.botonEditarDatos}</a
		>
		<ConfirmarEliminacion
			etiqueta={M.mercancias.eliminarEtiqueta}
			pregunta={M.mercancias.eliminarPregunta(nombre)}
			onEliminar={eliminar}
		/>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
	.precio-y-ganancia {
		display: grid;
		gap: 0.35rem;
	}
	.secundario {
		color: var(--color-text-secondary);
	}
</style>
