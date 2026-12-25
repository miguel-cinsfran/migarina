<script lang="ts">
	import { tick } from 'svelte';
	import { interpretarCantidad } from '$lib/dominio/entrada';
	import { MEDIDAS_DE_FABRICA, pesoPropuestoDeTaza, unidadesPara } from '$lib/dominio/medidas';
	import type { Ingrediente, Medidas, Unidad } from '$lib/dominio/tipos';
	import { familiaDe } from '$lib/dominio/unidades';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';
	import PesoDeTaza from './PesoDeTaza.svelte';
	import SelectorDeUnidad from './SelectorDeUnidad.svelte';
	import Mas from './iconos/Mas.svelte';

	let {
		ingredientes,
		uso = MEDIDAS_DE_FABRICA.uso,
		onAgregado,
		alFallar
	}: {
		ingredientes: (Ingrediente & { esReceta?: true; unidades?: Unidad[] })[];
		uso?: Medidas['uso'];
		onAgregado: (
			ingredienteId: string,
			cantidad: number,
			unidad: Unidad,
			gramosPorTaza?: number,
			esReceta?: true
		) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	let ingredienteId = $state('');
	let cantidad = $state('');
	let unidad = $state<Unidad>('g');
	let pesoDeTaza = $state('');
	let errores = $state<Record<string, string>>({});
	let referenciaIngrediente: HTMLSelectElement;

	let ingredienteElegido = $derived(
		ingredientes.find((ingrediente) => ingrediente.id === ingredienteId)
	);
	let necesitaPesoDeTaza = $derived(
		Boolean(
			ingredienteElegido &&
			ingredienteElegido.familia === 'peso' &&
			ingredienteElegido.gramosPorTaza === undefined &&
			familiaDe(unidad) === null
		)
	);

	function usoDe(
		elegido: { familia: Ingrediente['familia']; esReceta?: true; unidades?: Unidad[] } | undefined
	): Medidas['uso'] {
		if (!elegido?.esReceta) return uso;
		return elegido.unidades?.some((opcion) => familiaDe(opcion) === null) ? 'ambas' : 'gramos';
	}

	function cambiarIngrediente() {
		const elegido = ingredientes.find((ingrediente) => ingrediente.id === ingredienteId);
		unidad = elegido
			? ((elegido.unidades ?? unidadesPara(elegido.familia, usoDe(elegido)))[0] ?? 'g')
			: 'g';
		const propuesto = pesoPropuestoDeTaza(elegido?.nombre ?? '');
		pesoDeTaza = propuesto === null ? '' : String(propuesto);
	}

	async function agregar(evento: SubmitEvent) {
		evento.preventDefault();
		const nuevos: Record<string, string> = {};
		const cantidadInterpretada = interpretarCantidad(cantidad);
		const peso = necesitaPesoDeTaza ? interpretarCantidad(pesoDeTaza) : undefined;
		if (!ingredienteId || !ingredienteElegido) nuevos.ingrediente = M.recetas.eligeIngrediente;
		if (cantidadInterpretada === null) nuevos.cantidad = M.comun.errorCantidadPositiva;
		if (necesitaPesoDeTaza && peso === null) nuevos.pesoDeTaza = M.comun.errorCantidadPositiva;
		errores = nuevos;
		if (Object.keys(nuevos).length > 0 || cantidadInterpretada === null || !ingredienteElegido) {
			alFallar?.();
			await tick();
			if (errores.ingrediente) referenciaIngrediente.focus();
			else if (errores.cantidad) document.getElementById('cantidad-de-linea')?.focus();
			else if (errores.pesoDeTaza) document.getElementById('peso-de-taza-de-linea')?.focus();
			return;
		}

		if (peso != null)
			await onAgregado(
				ingredienteId,
				cantidadInterpretada,
				unidad,
				peso,
				ingredienteElegido.esReceta
			);
		else if (ingredienteElegido.esReceta)
			await onAgregado(ingredienteId, cantidadInterpretada, unidad, undefined, true);
		else await onAgregado(ingredienteId, cantidadInterpretada, unidad);
		ingredienteId = '';
		cantidad = '';
		unidad = 'g';
		pesoDeTaza = '';
		errores = {};
		await tick();
		referenciaIngrediente?.focus();
	}
</script>

<form novalidate onsubmit={agregar} aria-labelledby="agregar-linea">
	<h2 id="agregar-linea">{M.recetas.agregarLineaTitulo}</h2>
	{#if ingredientes.length === 0}
		<p id="sin-ingredientes">{M.recetas.sinIngredientesAviso}</p>
	{/if}
	<div class="campos">
		<div class="campo">
			<label for="ingrediente-de-linea" id="ingrediente-de-linea-etiqueta" aria-hidden="true"
				>{M.recetas.etiquetaIngrediente}</label
			>
			<select
				bind:this={referenciaIngrediente}
				id="ingrediente-de-linea"
				bind:value={ingredienteId}
				onchange={cambiarIngrediente}
				aria-labelledby="ingrediente-de-linea-etiqueta"
				aria-invalid={errores.ingrediente ? 'true' : undefined}
				aria-describedby={errores.ingrediente ? 'ingrediente-de-linea-error' : undefined}
			>
				<option value="">{M.recetas.eligeIngrediente}</option>
				{#each ingredientes as ingrediente (ingrediente.id)}
					<option value={ingrediente.id}>{ingrediente.nombre}</option>
				{/each}
			</select>
			{#if errores.ingrediente}<p id="ingrediente-de-linea-error" class="error">
					{errores.ingrediente}
				</p>{/if}
		</div>

		<CampoNumerico
			etiqueta={M.recetas.etiquetaCantidad}
			identificador="cantidad-de-linea"
			teclado="decimal"
			bind:valor={cantidad}
			mensajeError={errores.cantidad ?? ''}
		/>

		<SelectorDeUnidad
			identificador="unidad-de-linea"
			familia={ingredienteElegido?.familia ?? null}
			uso={usoDe(ingredienteElegido)}
			bind:valor={unidad}
		/>

		{#if necesitaPesoDeTaza}
			<PesoDeTaza
				identificador="peso-de-taza-de-linea"
				nombre={ingredienteElegido?.nombre ?? ''}
				bind:valor={pesoDeTaza}
				mensajeError={errores.pesoDeTaza ?? ''}
			/>
		{/if}
	</div>
	<button id="boton-agregar-linea" type="submit" class="boton-principal"
		><Mas tamano="1.25em" />{M.recetas.botonAgregarIngrediente}</button
	>
</form>

<style>
	form,
	.campos {
		display: grid;
		gap: 1rem;
	}
	h2,
	p {
		margin: 0;
	}
	.campo {
		display: grid;
		gap: 0.35rem;
	}
	label {
		font-weight: 600;
	}
	select {
		min-height: 44px;
		font: inherit;
	}
	select {
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		transition: border-color 150ms ease;
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}
	.error {
		color: var(--color-error);
	}
</style>
