<script lang="ts">
	import { tick } from 'svelte';
	import type { LineaConIngrediente } from '$lib/datos/consultas';
	import { interpretarCantidad } from '$lib/dominio/entrada';
	import { MEDIDAS_DE_FABRICA, pesoPropuestoDeTaza } from '$lib/dominio/medidas';
	import { textoDeCantidad } from '$lib/dominio/recetario';
	import type { Medidas, Unidad } from '$lib/dominio/tipos';
	import { familiaDe } from '$lib/dominio/unidades';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';
	import ListaEditable from './ListaEditable.svelte';
	import PesoDeTaza from './PesoDeTaza.svelte';
	import SelectorDeUnidad from './SelectorDeUnidad.svelte';

	let {
		lineas,
		uso = MEDIDAS_DE_FABRICA.uso,
		onCambiar,
		onQuitar,
		onEnfocarAgregar,
		alFallar
	}: {
		lineas: LineaConIngrediente[];
		uso?: Medidas['uso'];
		onCambiar?: (
			id: string,
			cantidad: number,
			unidad: Unidad,
			gramosPorTaza?: number
		) => void | Promise<void>;
		onQuitar: (id: string) => void | Promise<void>;
		onEnfocarAgregar: () => void;
		alFallar?: () => void;
	} = $props();

	let cantidadTexto = $state('');
	let unidadEditada = $state<Unidad>('g');
	let pesoDeTazaTexto = $state('');
	let errorCantidad = $state('');
	let errorPesoDeTaza = $state('');

	function partesDe(linea: LineaConIngrediente) {
		return {
			texto: linea.nombre || M.renglones.ingredienteFaltante,
			importe: { valor: textoDeCantidad(linea.cantidad, linea.unidad) }
		};
	}

	function necesitaPesoDeTaza(linea: LineaConIngrediente): boolean {
		return (
			!linea.esReceta &&
			linea.familia === 'peso' &&
			linea.gramosPorTaza === undefined &&
			familiaDe(unidadEditada) === null
		);
	}

	function abrir(linea: LineaConIngrediente) {
		cantidadTexto = String(linea.cantidad);
		unidadEditada = linea.unidad;
		const propuesto = pesoPropuestoDeTaza(linea.nombre);
		pesoDeTazaTexto = propuesto === null ? '' : String(propuesto);
		errorCantidad = '';
		errorPesoDeTaza = '';
		return linea.nombre ? `cantidad-${linea.id}` : '';
	}

	async function guardar(evento: SubmitEvent, linea: LineaConIngrediente, cerrar: () => void) {
		evento.preventDefault();
		const cantidad = interpretarCantidad(cantidadTexto);
		const peso = necesitaPesoDeTaza(linea) ? interpretarCantidad(pesoDeTazaTexto) : undefined;
		errorCantidad = cantidad === null ? M.comun.errorCantidadPositiva : '';
		errorPesoDeTaza =
			necesitaPesoDeTaza(linea) && peso === null ? M.comun.errorCantidadPositiva : '';
		if (cantidad === null || (necesitaPesoDeTaza(linea) && peso === null)) {
			alFallar?.();
			await tick();
			if (errorCantidad) document.getElementById(`cantidad-${linea.id}`)?.focus();
			else document.getElementById(`peso-de-taza-${linea.id}`)?.focus();
			return;
		}
		if (peso != null) await onCambiar?.(linea.id, cantidad, unidadEditada, peso);
		else await onCambiar?.(linea.id, cantidad, unidadEditada);
		errorCantidad = '';
		errorPesoDeTaza = '';
		cerrar();
	}
</script>

<section aria-labelledby="lineas-de-receta">
	<h2 id="lineas-de-receta">{M.recetas.lineasTitulo}</h2>
	{#if lineas.length === 0}
		<p>{M.recetas.lineasVacias}</p>
	{:else}
		<ListaEditable
			elementos={lineas}
			textoDe={(linea) =>
				M.recetas.linea(linea.nombre, textoDeCantidad(linea.cantidad, linea.unidad))}
			{partesDe}
			nombreQuitar={(linea) => M.recetas.quitarDe(linea.nombre)}
			alAbrir={abrir}
			alQuitar={(linea) => onQuitar(linea.id)}
			alVacia={onEnfocarAgregar}
		>
			{#snippet formulario(linea, cancelar, cerrar)}
				{#if linea.nombre}
					<form novalidate onsubmit={(evento) => guardar(evento, linea, cerrar)}>
						<CampoNumerico
							etiqueta={M.recetas.etiquetaCantidad}
							identificador={`cantidad-${linea.id}`}
							teclado="decimal"
							bind:valor={cantidadTexto}
							mensajeError={errorCantidad}
						/>
						<SelectorDeUnidad
							identificador={`unidad-${linea.id}`}
							familia={linea.familia}
							{uso}
							unidadGuardada={linea.unidad}
							bind:valor={unidadEditada}
						/>
						{#if necesitaPesoDeTaza(linea)}
							<PesoDeTaza
								identificador={`peso-de-taza-${linea.id}`}
								nombre={linea.nombre}
								bind:valor={pesoDeTazaTexto}
								mensajeError={errorPesoDeTaza}
							/>
						{/if}
						<div class="fila-de-botones">
							<button type="button" class="boton-secundario" onclick={cancelar}
								>{M.comun.botonCancelar}</button
							>
							<button type="submit" class="boton-principal">{M.comun.botonGuardarCambios}</button>
						</div>
					</form>
				{:else}
					<button type="button" class="boton-secundario" onclick={cancelar}
						>{M.comun.botonCancelar}</button
					>
				{/if}
			{/snippet}
		</ListaEditable>
	{/if}
</section>

<style>
	section {
		display: grid;
		gap: 0.75rem;
	}
	h2,
	p {
		margin: 0;
	}
</style>
