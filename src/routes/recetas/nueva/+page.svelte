<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeReceta from '$lib/componentes/FormularioDeReceta.svelte';
	import { crearReceta, type DatosDeReceta } from '$lib/datos/consultas';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	async function guardarReceta(datos: DatosDeReceta) {
		const id = await crearReceta(undefined, datos);
		sonido.reproducir('guardado');
		await goto(resolve(`/recetas/${id}/ingredientes` as '/recetas'));
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.recetas.formTituloAgregar)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/recetas" seccion={M.barra.nombres.recetas} />
	<h1 tabindex="-1">{M.recetas.formTituloAgregar}</h1>
	<FormularioDeReceta
		mostrarTitulo={false}
		borrador="receta-nueva"
		onGuardado={guardarReceta}
		alFallar={() => sonido.reproducir('error')}
	/>
</div>

<style>
	h1 {
		margin: 0;
	}
</style>
