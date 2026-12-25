<script lang="ts">
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import EdicionDeReceta from '$lib/componentes/EdicionDeReceta.svelte';
	import FormularioDePresentacion from '$lib/componentes/FormularioDePresentacion.svelte';
	import {
		agregarPresentacion,
		cambiarPresentacion,
		quitarPresentacion
	} from '$lib/datos/consultas';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const recetaId = page.params.id ?? '';
	let marco = $state<EdicionDeReceta>();

	async function agregar(nombre: string, piezas: number, precioCentavos: number) {
		await agregarPresentacion(undefined, recetaId, nombre, piezas, precioCentavos);
		await marco?.recargar();
		avisar(M.presentaciones.anuncioAgregada(nombre));
		sonido.reproducir('agregado');
	}

	async function cambiar(id: string, nombre: string, piezas: number, precioCentavos: number) {
		await cambiarPresentacion(undefined, recetaId, id, nombre, piezas, precioCentavos);
		await marco?.recargar();
		avisar(M.presentaciones.anuncioCambiada(nombre));
		sonido.reproducir('guardado');
	}

	async function quitar(id: string, nombre: string) {
		await quitarPresentacion(undefined, recetaId, id);
		await marco?.recargar();
		avisar(M.presentaciones.anuncioQuitada(nombre));
		sonido.reproducir('quitado');
	}
</script>

<EdicionDeReceta bind:this={marco} {recetaId} titulo={M.recetas.tituloPresentacionesDe}>
	{#snippet children({ receta, resumen, moneda })}
		<FormularioDePresentacion
			presentaciones={receta.presentaciones ?? []}
			{moneda}
			porPiezaCc={resumen.costoPiezaConocidoCc}
			onAgregar={agregar}
			onCambiar={cambiar}
			onQuitar={(id) =>
				quitar(id, receta.presentaciones?.find((item) => item.id === id)?.nombre ?? '')}
			alFallar={() => sonido.reproducir('error')}
		/>
	{/snippet}
</EdicionDeReceta>
