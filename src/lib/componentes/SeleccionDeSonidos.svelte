<script lang="ts">
	import { onMount } from 'svelte';
	import { anunciarPolite } from '$lib/a11y/live-region';
	import type { Ajustes } from '$lib/datos/consultas';
	import { M } from '$lib/mensajes/ui';
	import { AJUSTES } from '$lib/preferencias/ajustes';
	import { sonido } from '$lib/sonido/sonido';
	import type { TemaDeSonidos } from '$lib/sonido/eventos';
	import DeslizadorVolumen from './DeslizadorVolumen.svelte';
	import FilaInterruptor from './FilaInterruptor.svelte';
	import GrupoDeOpciones from './GrupoDeOpciones.svelte';

	let {
		sonidos,
		onGuardarAjustes
	}: {
		sonidos: boolean;
		onGuardarAjustes: (cambios: Partial<Omit<Ajustes, 'id'>>) => void | Promise<void>;
	} = $props();

	let volumen = $state(AJUSTES.efectos.volumen.leer());
	let tema = $state<string>(AJUSTES.efectos.tema.leer());

	onMount(() => {
		volumen = AJUSTES.efectos.volumen.leer();
		tema = AJUSTES.efectos.tema.leer();
	});

	const opciones = [
		{
			valor: 'reposteria',
			etiqueta: M.ajustes.temaDeSonidos.reposteriaEtiqueta,
			descripcion: M.ajustes.temaDeSonidos.reposteriaDescripcion
		},
		{
			valor: 'papel',
			etiqueta: M.ajustes.temaDeSonidos.papelEtiqueta,
			descripcion: M.ajustes.temaDeSonidos.papelDescripcion
		}
	];

	async function cambiarSonidos(valor: boolean) {
		await onGuardarAjustes({ sonidos: valor });
		sonido.habilitar(valor);
		if (valor) sonido.reproducir('ajuste');
	}

	function cambiarVolumen(valor: number) {
		volumen = valor;
		AJUSTES.efectos.volumen.guardar(valor);
		sonido.muestra('guardado');
	}

	function elegirTema(nuevo: string) {
		const preferencia = nuevo as TemaDeSonidos;
		AJUSTES.efectos.tema.guardar(preferencia);
		sonido.despertar();
		sonido.muestra('guardado');
		const etiqueta =
			preferencia === 'reposteria'
				? M.ajustes.temaDeSonidos.reposteriaEtiqueta
				: M.ajustes.temaDeSonidos.papelEtiqueta;
		anunciarPolite(M.ajustes.temaDeSonidos.anunciado(etiqueta));
	}
</script>

<section aria-label={M.ajustes.sonidosTitulo}>
	<div class="bloque">
		<FilaInterruptor
			nombre={M.ajustes.etiquetaSonidos}
			activado={sonidos}
			alCambiar={cambiarSonidos}
		/>
		<DeslizadorVolumen
			nombre={M.ajustes.volumen.nombre}
			valor={volumen}
			alSoltar={cambiarVolumen}
		/>
	</div>
	<GrupoDeOpciones
		leyenda={M.ajustes.temaDeSonidos.leyenda}
		nombre="tema-de-sonidos"
		{opciones}
		bind:valor={tema}
		alCambiar={elegirTema}
	/>
</section>

<style>
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}
</style>
