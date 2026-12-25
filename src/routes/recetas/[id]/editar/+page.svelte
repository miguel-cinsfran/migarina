<script lang="ts">
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import EdicionDeReceta from '$lib/componentes/EdicionDeReceta.svelte';
	import FormularioDeReceta from '$lib/componentes/FormularioDeReceta.svelte';
	import { actualizarReceta, recetasQueUsanReceta, type DatosDeReceta } from '$lib/datos/consultas';
	import { irAtras } from '$lib/navegacion/volver';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';

	let recetaId = $derived(page.params.id ?? '');
	let marco = $state<EdicionDeReceta>();
	let usadaPor = $state<string[]>([]);

	$effect(() => {
		const id = recetaId;
		if (id) void recetasQueUsanReceta(undefined, id).then((nombres) => (usadaPor = nombres));
	});

	async function guardar(datos: Omit<DatosDeReceta, 'recargoPorciento'>) {
		await actualizarReceta(undefined, recetaId, datos);
		await marco?.recargar();
		const aviso = M.recetas.anuncioRecetaGuardada(marco?.precioParaAnuncio() ?? '');
		await irAtras(`/recetas/${recetaId}`, datos.nombre);
		avisar(aviso);
		sonido.reproducir('guardado');
	}
</script>

<EdicionDeReceta bind:this={marco} {recetaId} titulo={M.recetas.tituloDatosDe}>
	{#snippet children({ receta })}
		<FormularioDeReceta
			inicial={{
				nombre: receta.nombre,
				piezas: receta.piezas,
				preparacion: receta.preparacion ?? '',
				minutosDeTrabajo: receta.minutosDeTrabajo,
				rinde: receta.rinde,
				soloDentro: receta.soloDentro,
				dibujo: receta.dibujo
			}}
			{usadaPor}
			mostrarTitulo={false}
			onGuardado={guardar}
			alFallar={() => sonido.reproducir('error')}
		/>
	{/snippet}
</EdicionDeReceta>
