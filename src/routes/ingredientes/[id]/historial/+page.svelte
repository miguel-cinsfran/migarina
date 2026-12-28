<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import AnotarPrecio from '$lib/componentes/AnotarPrecio.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import ListaEditable from '$lib/componentes/ListaEditable.svelte';
	import {
		corregirPrecio,
		historialDePrecios,
		listarIngredientes,
		obtenerAjustes,
		quitarPrecio
	} from '$lib/datos/consultas';
	import type { CambioDePrecio } from '$lib/datos/db';
	import { formatear } from '$lib/dominio/dinero';
	import { textoDeCantidadDeFamilia } from '$lib/dominio/recetario';
	import type { FamiliaUnidad, Moneda } from '$lib/dominio/tipos';
	import { fechaLarga } from '$lib/interfaz/fechas';
	import { unidadBaseDe } from '$lib/interfaz/unidades';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const ingredienteId = page.params.id ?? '';

	let nombre = $state<string>();
	let familia = $state<FamiliaUnidad>();
	let moneda = $state<Moneda>();
	let historial = $state<CambioDePrecio[]>([]);
	let noEncontrado = $state(false);
	let cargado = $state(false);
	let focoPuesto = false;

	$effect(() => {
		if (focoPuesto || !cargado) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	async function recargar() {
		historial = await historialDePrecios(undefined, ingredienteId);
	}

	function partesDe(cambio: CambioDePrecio) {
		return {
			texto: M.renglones.fecha(fechaLarga(cambio.fecha)),
			importe: {
				valor: formatear(cambio.precioCentavos, moneda!),
				nota: M.renglones.por(textoDeCantidadDeFamilia(cambio.cantidadBase, familia!))
			}
		};
	}

	onMount(async () => {
		const [ajustes, ingredientes] = await Promise.all([obtenerAjustes(), listarIngredientes()]);
		moneda = ajustes.moneda;
		const ingrediente = ingredientes.find((item) => item.id === ingredienteId);
		if (!ingrediente) {
			noEncontrado = true;
		} else {
			nombre = ingrediente.nombre;
			familia = ingrediente.familia;
			await recargar();
		}
		cargado = true;
	});
</script>

<svelte:head
	><title
		>{noEncontrado
			? M.ingredientes.noEncontradoTitulo
			: M.comun.tituloDe(
					nombre ? M.ingredientes.tituloPreciosDe(nombre) : M.ingredientes.detalleTituloDefecto
				)}</title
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
	{:else}
		<BotonVolver
			destino={`/ingredientes/${ingredienteId}`}
			seccion={nombre ?? M.ingredientes.detalleTituloDefecto}
		/>
		{#if nombre && familia && moneda}
			<h1 id="titulo-historial" tabindex="-1">
				{M.ingredientes.tituloPreciosDe(nombre)}
			</h1>
			<ListaEditable
				elementos={historial}
				textoDe={(cambio) =>
					M.ingredientes.lineaHistorial(
						fechaLarga(cambio.fecha),
						formatear(cambio.precioCentavos, moneda!),
						textoDeCantidadDeFamilia(cambio.cantidadBase, familia!)
					)}
				{partesDe}
				nombreQuitar={(cambio) => M.ingredientes.quitarPrecioDel(fechaLarga(cambio.fecha))}
				pregunta={(cambio) => M.ingredientes.preguntaQuitarPrecio(fechaLarga(cambio.fecha))}
				puedeQuitar={historial.length > 1}
				alAbrir={(cambio) => `precio-${cambio.id}`}
				alQuitar={async (cambio) => {
					await quitarPrecio(undefined, cambio.id);
					await recargar();
					avisar(M.ingredientes.avisoPrecioQuitado);
					sonido.reproducir('quitado');
				}}
				alVacia={() => document.getElementById('titulo-historial')?.focus()}
			>
				{#snippet formulario(cambio, cancelar, cerrar)}
					<AnotarPrecio
						identificador={cambio.id}
						moneda={moneda!}
						precioInicial={cambio.precioCentavos}
						cantidadInicial={cambio.cantidadBase}
						unidad={unidadBaseDe(familia!)}
						onGuardado={async (precioCentavos, cantidadBase) => {
							await corregirPrecio(undefined, cambio.id, precioCentavos, cantidadBase);
							await recargar();
							avisar(M.ingredientes.avisoPrecioCorregido);
							sonido.reproducir('guardado');
							cerrar();
						}}
						onCancelado={cancelar}
						escucharAtras={false}
						alFallar={() => sonido.reproducir('error')}
					/>
				{/snippet}
			</ListaEditable>
		{:else}
			<p>{M.ingredientes.historialCargando}</p>
		{/if}
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
