<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import EdicionDeReceta, { type DatosDeEdicion } from '$lib/componentes/EdicionDeReceta.svelte';
	import FormularioDePrecio from '$lib/componentes/FormularioDePrecio.svelte';
	import {
		costoDeReceta,
		guardarPrecioDeReceta,
		obtenerAjustes,
		type DatosDePrecio
	} from '$lib/datos/consultas';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import { M, textoDeGanancia } from '$lib/mensajes/ui';
	import { irAtras } from '$lib/navegacion/volver';
	import { sonido } from '$lib/sonido/sonido';

	let recetaId = $derived(page.params.id ?? '');
	let actual = $state<DatosDeEdicion>();
	let recargoGeneral = $state<number>();

	onMount(async () => {
		recargoGeneral = (await obtenerAjustes()).recargoPorciento;
	});

	async function guardar(datos: DatosDePrecio) {
		await guardarPrecioDeReceta(undefined, recetaId, datos);
		const resumen = await costoDeReceta(undefined, recetaId);
		const { moneda, receta } = actual!;
		const precio = resumen.precioPiezaCentavos;
		const ganancia =
			precio !== null && resumen.gananciaPiezaCc !== null
				? textoDeGanancia(precio, resumen.gananciaPiezaCc, moneda)
				: '';
		avisar(M.comun.precioGuardado(precio !== null ? formatear(precio, moneda) : '', ganancia));
		sonido.reproducir('guardado');
		await irAtras(`/recetas/${recetaId}`, receta.nombre);
	}
</script>

<EdicionDeReceta
	{recetaId}
	titulo={M.comun.tituloPrecioDe}
	alCargar={(datos) => {
		actual = datos;
	}}
>
	{#snippet children({ receta, resumen, moneda })}
		{#if resumen.costoPiezaConocidoCc !== null && resumen.costoPiezaConocidoCc > 0}
			<p>{M.comun.cuestaCadaPieza(formatear(aCentavos(resumen.costoPiezaConocidoCc), moneda))}</p>
		{/if}
		{#if recargoGeneral !== undefined}
			<FormularioDePrecio
				{moneda}
				{recargoGeneral}
				recargoPorciento={receta.recargoPorciento}
				precioFijoCentavos={receta.precioFijoCentavos}
				precioDeHoy={resumen.precioPiezaCentavos}
				onGuardado={guardar}
				alFallar={() => sonido.reproducir('error')}
			/>
		{/if}
	{/snippet}
</EdicionDeReceta>

<style>
	p {
		margin: 0;
	}
</style>
