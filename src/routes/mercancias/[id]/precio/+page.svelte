<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDePrecio from '$lib/componentes/FormularioDePrecio.svelte';
	import {
		guardarPrecioDeMercancia,
		listarMercanciasConCosto,
		obtenerAjustes,
		obtenerMercancia,
		type DatosDePrecio,
		type MercanciaConCosto
	} from '$lib/datos/consultas';
	import type { Mercancia } from '$lib/datos/db';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import type { Moneda } from '$lib/dominio/tipos';
	import { M, textoDeGanancia } from '$lib/mensajes/ui';
	import { irAtras } from '$lib/navegacion/volver';
	import { sonido } from '$lib/sonido/sonido';

	let mercancia = $state<Mercancia>();
	let resumen = $state<MercanciaConCosto>();
	let moneda = $state<Moneda>();
	let recargoGeneral = $state<number>();
	let noEncontrada = $state(false);
	let mercanciaId = $derived(page.params.id ?? '');
	let focoPuesto = false;

	$effect(() => {
		if (focoPuesto || !(noEncontrada || (mercancia && moneda))) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	async function cargar() {
		if (!mercanciaId) {
			noEncontrada = true;
			return;
		}
		const [ajustes, encontrada, lista] = await Promise.all([
			obtenerAjustes(),
			obtenerMercancia(undefined, mercanciaId),
			listarMercanciasConCosto()
		]);
		if (!encontrada) {
			noEncontrada = true;
			return;
		}
		moneda = ajustes.moneda;
		recargoGeneral = ajustes.recargoPorciento;
		mercancia = encontrada;
		resumen = lista.find((item) => item.id === mercanciaId);
	}

	async function guardar(datos: DatosDePrecio) {
		await guardarPrecioDeMercancia(undefined, mercanciaId, datos);
		const [ajustes, lista] = await Promise.all([obtenerAjustes(), listarMercanciasConCosto()]);
		const actualizado = lista.find((item) => item.id === mercanciaId);
		const precio = actualizado?.precioVentaCentavos ?? null;
		const ganancia =
			precio !== null && actualizado?.gananciaCc != null
				? textoDeGanancia(precio, actualizado.gananciaCc, ajustes.moneda)
				: '';
		avisar(
			M.comun.precioGuardado(precio !== null ? formatear(precio, ajustes.moneda) : '', ganancia)
		);
		sonido.reproducir('guardado');
		await irAtras(`/mercancias/${mercanciaId}`, mercancia?.nombre ?? '');
	}

	onMount(cargar);
</script>

<svelte:head
	><title
		>{mercancia
			? M.comun.tituloPrecioDe(mercancia.nombre)
			: noEncontrada
				? M.mercancias.noEncontradaTitulo
				: M.mercancias.detalleTituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrada}
		<BotonVolver destino="/mercancias" seccion={M.barra.nombres.mercancias} />
		<h1 tabindex="-1">{M.mercancias.noEncontradaTitulo}</h1>
		<p>{M.mercancias.noEncontradaTexto}</p>
	{:else if mercancia && moneda && recargoGeneral !== undefined}
		<BotonVolver destino={`/mercancias/${mercanciaId}`} seccion={mercancia.nombre} />
		<h1 tabindex="-1">{M.comun.tituloPrecioDe(mercancia.nombre)}</h1>
		{#if resumen?.costoUnitarioCc != null}
			<p>{M.comun.cuestaCadaUno(formatear(aCentavos(resumen.costoUnitarioCc), moneda))}</p>
		{/if}
		<FormularioDePrecio
			{moneda}
			{recargoGeneral}
			recargoPorciento={mercancia.recargoPorciento}
			precioFijoCentavos={mercancia.precioFijoCentavos}
			precioDeHoy={resumen?.precioVentaCentavos ?? null}
			onGuardado={guardar}
			alFallar={() => sonido.reproducir('error')}
		/>
	{:else}
		<p>{M.mercancias.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
