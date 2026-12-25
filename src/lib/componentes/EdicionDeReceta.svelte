<script lang="ts" module>
	import type { RecetaGuardada } from '$lib/datos/db';
	import type { ResumenDeReceta } from '$lib/datos/consultas';
	import type { Moneda } from '$lib/dominio/tipos';

	export interface DatosDeEdicion {
		receta: RecetaGuardada;
		resumen: ResumenDeReceta;
		moneda: Moneda;
	}
</script>

<script lang="ts">
	import { onMount, tick, type Snippet } from 'svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import { costoDeReceta, obtenerAjustes, obtenerReceta } from '$lib/datos/consultas';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import { M } from '$lib/mensajes/ui';
	import BotonVolver from './BotonVolver.svelte';

	// Marco comun de las pantallas que cuelgan de una receta: cargar la
	// receta, volver a su ficha y el h1.
	let {
		recetaId,
		titulo,
		alCargar,
		children
	}: {
		recetaId: string;
		titulo: (nombre: string) => string;
		alCargar?: (datos: DatosDeEdicion) => void | Promise<void>;
		children: Snippet<[DatosDeEdicion]>;
	} = $props();

	let datos = $state<DatosDeEdicion>();
	let noEncontrada = $state(false);

	export async function recargar() {
		const receta = await obtenerReceta(undefined, recetaId);
		if (!receta) {
			noEncontrada = true;
			return;
		}
		const [resumen, ajustes] = await Promise.all([
			costoDeReceta(undefined, recetaId),
			obtenerAjustes()
		]);
		datos = { receta, resumen, moneda: ajustes.moneda };
		await alCargar?.(datos);
	}

	export function precioParaAnuncio(): string {
		if (!datos) return M.recetas.anuncioPiezasFaltan;
		const { receta, resumen, moneda } = datos;
		if (receta.soloDentro) {
			if (resumen.costoPiezaConocidoCc !== null)
				return M.soloDentro.costoTanda(formatear(aCentavos(resumen.totalCc), moneda));
			if (resumen.faltantes.length > 0) return M.recetas.anuncioCostoIncompleto;
			return M.recetas.anuncioSinIngredientes;
		}
		if (resumen.precioPiezaCentavos !== null)
			return M.recetas.anuncioPrecioPieza(formatear(resumen.precioPiezaCentavos, moneda));
		if (receta.piezas <= 0) return M.recetas.anuncioPiezasFaltan;
		if (resumen.faltantes.length > 0) return M.recetas.anuncioCostoIncompleto;
		return M.recetas.anuncioSinIngredientes;
	}

	onMount(async () => {
		if (recetaId) await recargar();
		else noEncontrada = true;
		await tick();
		enfocarLlegada();
	});
</script>

<svelte:head
	><title>{datos ? titulo(datos.receta.nombre) : M.recetas.detalleTituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrada}
		<BotonVolver destino="/recetas" seccion={M.barra.nombres.recetas} />
		<h1 tabindex="-1">{M.recetas.noEncontradaTitulo}</h1>
		<p>{M.recetas.noEncontradaTexto}</p>
	{:else if datos}
		<BotonVolver destino={`/recetas/${recetaId}`} seccion={datos.receta.nombre} />
		<h1 tabindex="-1">{titulo(datos.receta.nombre)}</h1>
		{@render children(datos)}
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
