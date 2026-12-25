<script lang="ts">
	import { tick, untrack } from 'svelte';
	import CampoNumerico from '$lib/componentes/CampoNumerico.svelte';
	import Calculadora from '$lib/componentes/iconos/Calculadora.svelte';
	import { factorDeTandas } from '$lib/dominio/tandas';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let { tandas, alCambiar }: { tandas: number; alCambiar: (tandas: number) => void } = $props();

	function opcionDe(tandas: number): string {
		return tandas === 0.5 || tandas === 1 || tandas === 2 ? String(tandas) : 'otra';
	}

	const opciones = [
		{ valor: '0.5', etiqueta: M.recetas.cantidadMedia },
		{ valor: '1', etiqueta: M.recetas.cantidadUna },
		{ valor: '2', etiqueta: M.recetas.cantidadDoble },
		{ valor: 'otra', etiqueta: M.recetas.cantidadOtra }
	];

	const inicial = untrack(() => {
		const elegida = opcionDe(tandas);
		return { elegida, texto: elegida === 'otra' ? String(tandas) : '' };
	});
	let opcion = $state(inicial.elegida);
	let textoLibre = $state(inicial.texto);
	let errorTandas = $state('');

	function elegir(evento: Event) {
		opcion = (evento.currentTarget as HTMLSelectElement).value;
		errorTandas = '';
		if (opcion !== 'otra') alCambiar(Number(opcion));
	}

	async function calcularOtra(evento: SubmitEvent) {
		evento.preventDefault();
		const factor = factorDeTandas('otra', textoLibre);
		if (factor === null) {
			errorTandas = M.recetas.errorTandasLibres;
			sonido.reproducir('error');
			await tick();
			document.getElementById('tandas-libres')?.focus();
			return;
		}
		errorTandas = '';
		alCambiar(factor);
	}
</script>

<div class="cantidad">
	<label for="cantidad-a-preparar" id="cantidad-a-preparar-etiqueta" aria-hidden="true"
		>{M.recetas.cantidadTandaLeyenda}</label
	>
	<select
		id="cantidad-a-preparar"
		aria-labelledby="cantidad-a-preparar-etiqueta"
		value={opcion}
		onchange={elegir}
	>
		{#each opciones as opcionDisponible (opcionDisponible.valor)}
			<option value={opcionDisponible.valor}>{opcionDisponible.etiqueta}</option>
		{/each}
	</select>
	{#if opcion === 'otra'}
		<form novalidate onsubmit={calcularOtra}>
			<CampoNumerico
				etiqueta={M.recetas.etiquetaTandasLibres}
				identificador="tandas-libres"
				teclado="decimal"
				bind:valor={textoLibre}
				mensajeError={errorTandas}
			/>
			<button type="submit" class="boton-secundario"
				><Calculadora tamano="1.25em" />{M.recetas.botonCalcularTandas}</button
			>
		</form>
	{/if}
</div>

<style>
	.cantidad {
		display: grid;
		gap: 0.5rem;
	}
	label {
		font-weight: 600;
	}
	select {
		min-height: 44px;
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
		font: inherit;
	}
	form {
		display: grid;
		gap: 1rem;
	}
</style>
