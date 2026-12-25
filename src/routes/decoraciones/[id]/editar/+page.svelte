<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeDecoracion from '$lib/componentes/FormularioDeDecoracion.svelte';
	import {
		actualizarDecoracion,
		obtenerAjustes,
		obtenerDecoracion,
		type DatosDeDecoracion
	} from '$lib/datos/consultas';
	import type { DecoracionGuardada } from '$lib/datos/db';
	import type { Moneda } from '$lib/dominio/tipos';
	import { irAtras } from '$lib/navegacion/volver';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let decoracion = $state<DecoracionGuardada>();
	let moneda = $state<Moneda>();
	let noEncontrado = $state(false);
	let decoracionId = $derived(page.params.id ?? '');

	async function cargar() {
		const ajustes = await obtenerAjustes();
		moneda = ajustes.moneda;
		const encontrada = await obtenerDecoracion(undefined, decoracionId);
		if (!encontrada) noEncontrado = true;
		else decoracion = encontrada;
		await tick();
		enfocarLlegada();
	}

	async function guardar(datos: DatosDeDecoracion) {
		await actualizarDecoracion(undefined, decoracionId, datos);
		const aviso = M.ajustes.cambiosGuardados;
		await irAtras(`/decoraciones/${decoracionId}`, datos.nombre);
		avisar(aviso);
		sonido.reproducir('guardado');
	}

	onMount(cargar);
</script>

<svelte:head
	><title
		>{decoracion
			? M.decoraciones.tituloDatosDe(decoracion.nombre)
			: noEncontrado
				? M.decoraciones.noEncontradoTitulo
				: M.decoraciones.detalleTituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrado}
		<BotonVolver destino="/decoraciones" seccion={M.decoraciones.titulo} />
		<h1 tabindex="-1">{M.decoraciones.noEncontradoTitulo}</h1>
		<p>{M.decoraciones.noEncontradoTexto}</p>
	{:else if decoracion && moneda}
		<BotonVolver destino={`/decoraciones/${decoracionId}`} seccion={decoracion.nombre} />
		<h1 tabindex="-1">{M.decoraciones.tituloDatosDe(decoracion.nombre)}</h1>
		<FormularioDeDecoracion
			{moneda}
			inicial={{ nombre: decoracion.nombre, precioCentavos: decoracion.precioCentavos }}
			textoBoton={M.comun.botonGuardarCambios}
			onGuardado={guardar}
			alFallar={() => sonido.reproducir('error')}
			identificador="decoracion"
		/>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
