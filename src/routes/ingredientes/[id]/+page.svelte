<script lang="ts">
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import AnotarPrecio from '$lib/componentes/AnotarPrecio.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import ConfirmarEliminacion from '$lib/componentes/ConfirmarEliminacion.svelte';
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import Balanza from '$lib/componentes/iconos/Balanza.svelte';
	import Etiqueta from '$lib/componentes/iconos/Etiqueta.svelte';
	import Historial from '$lib/componentes/iconos/Historial.svelte';
	import Lapiz from '$lib/componentes/iconos/Lapiz.svelte';
	import Olla from '$lib/componentes/iconos/Olla.svelte';
	import {
		anotarPrecioConImpacto,
		eliminarIngrediente,
		historialDePrecios,
		listarIngredientes,
		obtenerAjustes,
		recetasConCantidadDeIngrediente,
		recetasQueUsan
	} from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { formatear } from '$lib/dominio/dinero';
	import { textoDeCantidadDeFamilia } from '$lib/dominio/recetario';
	import { unidadBaseDe } from '$lib/interfaz/unidades';
	import { irAtras } from '$lib/navegacion/volver';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const ingredienteId = page.params.id ?? '';
	const ajustes = enVivo('ajustes', obtenerAjustes);
	const ingredientesVivos = enVivo('ingredientes', listarIngredientes);
	const historialVivo = enVivo(`historial-${ingredienteId}`, () =>
		historialDePrecios(undefined, ingredienteId)
	);
	const recetasVivas = enVivo(`recetas-ingrediente-${ingredienteId}`, () =>
		recetasConCantidadDeIngrediente(undefined, ingredienteId)
	);

	let moneda = $derived(ajustes.valor?.moneda);
	let ingrediente = $derived(ingredientesVivos.valor?.find((item) => item.id === ingredienteId));
	let noEncontrado = $derived(ingredientesVivos.valor !== undefined && !ingrediente);
	let formularioAbierto = $state(false);
	let botonAnotar = $state<HTMLButtonElement>();
	let focoPuesto = false;

	$effect(() => {
		if (focoPuesto || (!noEncontrado && !(ingrediente && moneda))) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	async function guardarPrecio(precioCentavos: number, cantidadBase: number) {
		const impacto = await anotarPrecioConImpacto(
			undefined,
			ingredienteId,
			precioCentavos,
			cantidadBase
		);
		avisar(M.ingredientes.avisoPrecio(impacto, moneda!));
		sonido.reproducir('guardado');
		formularioAbierto = false;
		await tick();
		botonAnotar?.focus();
	}

	async function cerrarFormulario() {
		sonido.reproducir('cancelar');
		formularioAbierto = false;
		await tick();
		botonAnotar?.focus();
	}

	async function verificarUso(): Promise<string | null> {
		const usos = await recetasQueUsan(undefined, ingredienteId);
		if (usos.length === 0) return null;
		return M.ingredientes.eliminarBloqueo(ingrediente!.nombre, usos);
	}

	async function eliminar() {
		await eliminarIngrediente(undefined, ingredienteId);
		sonido.reproducir('eliminado');
		await irAtras('/ingredientes', M.barra.nombres.ingredientes);
	}
</script>

<svelte:head
	><title>{ingrediente?.nombre ?? M.ingredientes.detalleTituloDefecto}</title></svelte:head
>

<div class="pantalla">
	<BotonVolver destino="/ingredientes" seccion={M.barra.nombres.ingredientes} />
	{#if noEncontrado}
		<h1 tabindex="-1">{M.ingredientes.noEncontradoTitulo}</h1>
		<p>{M.ingredientes.noEncontradoTexto}</p>
	{:else if ingrediente && moneda}
		<h1 tabindex="-1">{ingrediente.nombre}</h1>
		<p>
			{M.ingredientes.precioActual(
				formatear(ingrediente.precioCentavos, moneda),
				textoDeCantidadDeFamilia(ingrediente.cantidadBase, ingrediente.familia)
			)}
		</p>
		{#if !formularioAbierto}
			<button
				bind:this={botonAnotar}
				type="button"
				class="boton-principal"
				onclick={() => {
					sonido.reproducir('abrir');
					formularioAbierto = true;
				}}><Etiqueta tamano="1.25em" />{M.ingredientes.anotarPrecio}</button
			>
		{/if}
		{#if formularioAbierto}
			<AnotarPrecio
				identificador={ingredienteId}
				{moneda}
				cantidadInicial={ingrediente.cantidadBase}
				unidad={unidadBaseDe(ingrediente.familia)}
				onGuardado={guardarPrecio}
				onCancelado={cerrarFormulario}
				alFallar={() => sonido.reproducir('error')}
			/>
		{/if}
		<ul class="bloque">
			{#if ingrediente.familia === 'peso'}
				<li>
					<FilaDeAjuste
						titulo={M.medidas.filaTazaTitulo}
						valor={ingrediente.gramosPorTaza
							? M.medidas.valorTaza(ingrediente.gramosPorTaza)
							: M.medidas.sinPeso}
						icono={Balanza}
						destino={`/ingredientes/${ingredienteId}/taza`}
					/>
				</li>
			{/if}
			<li>
				<FilaDeAjuste
					titulo={M.ingredientes.recetasQueLlevanTitulo}
					valor={recetasVivas.valor
						? M.ingredientes.valorRecetas(recetasVivas.valor.length)
						: undefined}
					icono={Olla}
					destino={`/ingredientes/${ingredienteId}/recetas`}
				/>
			</li>
			<li>
				<FilaDeAjuste
					titulo={M.ingredientes.historialTitulo}
					valor={historialVivo.valor === undefined
						? M.ingredientes.historialCargando
						: historialVivo.valor.length === 0
							? M.ingredientes.historialVacio
							: M.ingredientes.valorPrecios(historialVivo.valor.length)}
					icono={Historial}
					destino={`/ingredientes/${ingredienteId}/historial`}
				/>
			</li>
		</ul>
		<a
			class="boton-secundario"
			href={resolve(`/ingredientes/${ingredienteId}/editar` as '/recetas')}
			onclick={() => sonido.reproducir('abrir')}
			><Lapiz tamano="1.25em" />{M.ingredientes.botonCambiarNombre}</a
		>
		<ConfirmarEliminacion
			etiqueta={M.ingredientes.eliminarEtiqueta}
			pregunta={M.ingredientes.eliminarPregunta(ingrediente.nombre)}
			onEliminar={eliminar}
			verificar={verificarUso}
		/>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
