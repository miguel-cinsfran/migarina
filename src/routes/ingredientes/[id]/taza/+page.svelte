<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import CampoNumerico from '$lib/componentes/CampoNumerico.svelte';
	import { guardarPesoDeTaza, listarIngredientes } from '$lib/datos/consultas';
	import { interpretarCantidad } from '$lib/dominio/entrada';
	import { pesoPropuestoDeTaza } from '$lib/dominio/medidas';
	import type { Ingrediente } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { irAtras } from '$lib/navegacion/volver';
	import { sonido } from '$lib/sonido/sonido';

	const ingredienteId = page.params.id ?? '';

	let ingrediente = $state<Ingrediente>();
	let valor = $state('');
	let ayuda = $state<string>();
	let error = $state('');
	let cargado = $state(false);
	let noEncontrado = $state(false);
	let focoPuesto = false;

	$effect(() => {
		if (focoPuesto || !cargado) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	onMount(async () => {
		const encontrado = (await listarIngredientes()).find((item) => item.id === ingredienteId);
		if (!encontrado || encontrado.familia !== 'peso') {
			noEncontrado = true;
		} else {
			ingrediente = encontrado;
			const propuesto =
				encontrado.gramosPorTaza === undefined ? pesoPropuestoDeTaza(encontrado.nombre) : null;
			valor = String(encontrado.gramosPorTaza ?? propuesto ?? '');
			if (propuesto !== null) ayuda = M.medidas.ayudaPesoPropuesto;
		}
		cargado = true;
	});

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const gramos = interpretarCantidad(valor);
		if (gramos === null) {
			error = M.comun.errorCantidadPositiva;
			sonido.reproducir('error');
			await tick();
			document.getElementById('peso-de-taza')?.focus();
			return;
		}
		error = '';
		const cambios = await guardarPesoDeTaza(undefined, ingredienteId, gramos);
		const aviso = M.medidas.avisoGuardado(cambios);
		await irAtras(`/ingredientes/${ingredienteId}`, ingrediente!.nombre);
		avisar(aviso);
		sonido.reproducir('guardado');
	}
</script>

<svelte:head
	><title
		>{noEncontrado
			? M.ingredientes.noEncontradoTitulo
			: ingrediente
				? M.comun.tituloDe(M.medidas.tituloTazaDe(ingrediente.nombre))
				: M.ingredientes.detalleTituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrado}
		<BotonVolver
			destino={`/ingredientes/${ingredienteId}`}
			seccion={M.ingredientes.detalleTituloDefecto}
		/>
		<h1 tabindex="-1">{M.ingredientes.noEncontradoTitulo}</h1>
		<p>{M.ingredientes.noEncontradoTexto}</p>
	{:else if ingrediente}
		<BotonVolver destino={`/ingredientes/${ingredienteId}`} seccion={ingrediente.nombre} />
		<h1 tabindex="-1">{M.medidas.tituloTazaDe(ingrediente.nombre)}</h1>
		<form novalidate onsubmit={guardar}>
			<CampoNumerico
				etiqueta={M.medidas.etiquetaPesoDeTaza}
				identificador="peso-de-taza"
				teclado="decimal"
				bind:valor
				{ayuda}
				mensajeError={error}
			/>
			<button type="submit" class="boton-principal">{M.comun.botonGuardarCambios}</button>
		</form>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}

	form {
		display: grid;
		gap: 1rem;
	}
</style>
