<script lang="ts">
	import { onMount } from 'svelte';
	import { anunciarPolite } from '$lib/a11y/live-region';
	import {
		aplicarMovimiento,
		guardarAnimaciones,
		leerAnimaciones,
		type PreferenciaAnimaciones
	} from '$lib/aspecto/movimiento';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import GrupoDeOpciones from './GrupoDeOpciones.svelte';

	let eleccion = $state<string>(leerAnimaciones());

	onMount(() => {
		eleccion = leerAnimaciones();
	});

	const opciones = [
		{
			valor: 'sistema',
			etiqueta: M.ajustes.movimiento.sistemaEtiqueta,
			descripcion: M.ajustes.movimiento.sistemaDescripcion
		},
		{
			valor: 'activadas',
			etiqueta: M.ajustes.movimiento.activadasEtiqueta,
			descripcion: M.ajustes.movimiento.activadasDescripcion
		},
		{
			valor: 'desactivadas',
			etiqueta: M.ajustes.movimiento.desactivadasEtiqueta,
			descripcion: M.ajustes.movimiento.desactivadasDescripcion
		}
	];

	function etiquetaDe(preferencia: PreferenciaAnimaciones): string {
		if (preferencia === 'sistema') return M.ajustes.movimiento.sistemaEtiqueta;
		if (preferencia === 'desactivadas') return M.ajustes.movimiento.desactivadasEtiqueta;
		return M.ajustes.movimiento.activadasEtiqueta;
	}

	function alElegir(nuevo: string): void {
		const preferencia = nuevo as PreferenciaAnimaciones;
		guardarAnimaciones(preferencia);
		aplicarMovimiento();
		sonido.reproducir('ajuste');
		anunciarPolite(M.ajustes.movimiento.anunciado(etiquetaDe(preferencia)));
	}
</script>

<section aria-label={M.ajustes.movimiento.leyenda}>
	<GrupoDeOpciones
		leyenda={M.ajustes.movimiento.leyenda}
		nombre="animaciones"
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
</style>
