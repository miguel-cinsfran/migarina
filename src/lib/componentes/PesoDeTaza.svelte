<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';

	let {
		identificador,
		nombre,
		valor = $bindable(''),
		mensajeError = ''
	}: {
		identificador: string;
		nombre: string;
		valor?: string;
		mensajeError?: string;
	} = $props();
</script>

<CampoNumerico
	etiqueta={M.recetas.etiquetaPesoDeTaza(nombre)}
	{identificador}
	teclado="decimal"
	bind:valor
	{mensajeError}
	ayuda={M.recetas.ayudaPesoDeTaza}
/>
