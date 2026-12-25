<script lang="ts">
	import { onMount } from 'svelte';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import GrupoDeOpciones from './GrupoDeOpciones.svelte';
	import {
		aplicarPreferenciaAspecto,
		guardarAspecto,
		leerAspecto,
		type PreferenciaAspecto
	} from '$lib/aspecto/aspecto';
	import { etiquetaDeAspecto } from '$lib/interfaz/etiquetas';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	let eleccion = $state<string>(leerAspecto());

	let { mostrarTitulo = true }: { mostrarTitulo?: boolean } = $props();

	onMount(() => {
		eleccion = leerAspecto();
	});

	const opciones = $derived([
		{
			valor: 'sistema',
			etiqueta: M.ajustes.aspecto.sistemaEtiqueta,
			descripcion: M.ajustes.aspecto.sistemaDescripcion
		},
		{
			valor: 'claro',
			etiqueta: M.ajustes.aspecto.claroEtiqueta,
			descripcion: M.ajustes.aspecto.claroDescripcion
		},
		{
			valor: 'oscuro',
			etiqueta: M.ajustes.aspecto.oscuroEtiqueta,
			descripcion: M.ajustes.aspecto.oscuroDescripcion
		},
		{
			valor: 'contraste',
			etiqueta: M.ajustes.aspecto.contrasteEtiqueta,
			descripcion: M.ajustes.aspecto.contrasteDescripcion
		}
	]);

	function alElegir(nuevo: string): void {
		const preferencia = nuevo as PreferenciaAspecto;
		guardarAspecto(preferencia);
		aplicarPreferenciaAspecto();
		sonido.reproducir('ajuste');
		avisar(M.ajustes.aspecto.anunciado(etiquetaDeAspecto(preferencia)));
	}
</script>

<section
	aria-labelledby={mostrarTitulo ? 'titulo-aspecto' : undefined}
	aria-label={mostrarTitulo ? undefined : M.ajustes.aspecto.titulo}
>
	{#if mostrarTitulo}
		<h2 id="titulo-aspecto">{M.ajustes.aspecto.titulo}</h2>
	{/if}
	<GrupoDeOpciones
		leyenda={M.ajustes.aspecto.leyenda}
		nombre="aspecto"
		{opciones}
		bind:valor={eleccion}
		alCambiar={alElegir}
	/>
</section>

<style>
	section {
		display: grid;
		gap: 1rem;
	}

	h2 {
		margin: 0;
	}
</style>
