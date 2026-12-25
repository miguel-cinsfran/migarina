<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeMercancia, {
		type DatosDeMercancia
	} from '$lib/componentes/FormularioDeMercancia.svelte';
	import { actualizarMercancia, obtenerMercancia } from '$lib/datos/consultas';
	import type { Mercancia } from '$lib/datos/db';
	import { irAtras } from '$lib/navegacion/volver';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let mercancia = $state<Mercancia>();
	let noEncontrada = $state(false);
	let mercanciaId = $derived(page.params.id ?? '');

	async function cargar() {
		const encontrada = mercanciaId ? await obtenerMercancia(undefined, mercanciaId) : undefined;
		if (!encontrada) noEncontrada = true;
		else mercancia = encontrada;
		await tick();
		enfocarLlegada();
	}

	async function guardar(datos: DatosDeMercancia) {
		await actualizarMercancia(undefined, mercanciaId, datos);
		mercancia = await obtenerMercancia(undefined, mercanciaId);
		const aviso = M.mercancias.mercanciaGuardada;
		await irAtras(`/mercancias/${mercanciaId}`, datos.nombre);
		avisar(aviso);
		sonido.reproducir('guardado');
	}

	onMount(cargar);
</script>

<svelte:head
	><title
		>{mercancia
			? M.mercancias.tituloDatosDe(mercancia.nombre)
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
	{:else if mercancia}
		<BotonVolver destino={`/mercancias/${mercanciaId}`} seccion={mercancia.nombre} />
		<h1 tabindex="-1">{M.mercancias.tituloDatosDe(mercancia.nombre)}</h1>
		<FormularioDeMercancia
			inicial={{ nombre: mercancia.nombre }}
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
