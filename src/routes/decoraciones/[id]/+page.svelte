<script lang="ts">
	import { tick } from 'svelte';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import ConfirmarEliminacion from '$lib/componentes/ConfirmarEliminacion.svelte';
	import FilaDeAjuste from '$lib/componentes/FilaDeAjuste.svelte';
	import Lapiz from '$lib/componentes/iconos/Lapiz.svelte';
	import Olla from '$lib/componentes/iconos/Olla.svelte';
	import {
		eliminarDecoracion,
		listarDecoraciones,
		obtenerAjustes,
		recetasConDecoracion,
		recetasQueUsanDecoracion
	} from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { formatear } from '$lib/dominio/dinero';
	import { irAtras } from '$lib/navegacion/volver';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const decoracionId = page.params.id ?? '';
	const ajustes = enVivo('ajustes', obtenerAjustes);
	const decoracionesVivas = enVivo('decoraciones', listarDecoraciones);
	const recetasVivas = enVivo(`recetas-decoracion-${decoracionId}`, () =>
		recetasConDecoracion(undefined, decoracionId)
	);

	let decoracion = $derived(decoracionesVivas.valor?.find((item) => item.id === decoracionId));
	let moneda = $derived(ajustes.valor?.moneda);
	let noEncontrado = $derived(decoracionesVivas.valor !== undefined && !decoracion);
	let focoPuesto = false;

	$effect(() => {
		if (focoPuesto || (!noEncontrado && !(decoracion && moneda))) return;
		focoPuesto = true;
		void tick().then(() => enfocarLlegada());
	});

	async function verificarUso(): Promise<string | null> {
		const recetas = await recetasQueUsanDecoracion(undefined, decoracionId);
		if (recetas.length === 0) return null;
		return M.decoraciones.eliminarBloqueo(decoracion!.nombre, recetas);
	}

	async function eliminar() {
		await eliminarDecoracion(undefined, decoracionId);
		sonido.reproducir('eliminado');
		await irAtras('/decoraciones', M.decoraciones.titulo);
	}
</script>

<svelte:head><title>{decoracion?.nombre ?? M.decoraciones.detalleTituloDefecto}</title></svelte:head
>

<div class="pantalla">
	<BotonVolver destino="/decoraciones" seccion={M.decoraciones.titulo} />
	{#if noEncontrado}
		<h1 tabindex="-1">{M.decoraciones.noEncontradoTitulo}</h1>
		<p>{M.decoraciones.noEncontradoTexto}</p>
	{:else if decoracion && moneda}
		<h1 tabindex="-1">{decoracion.nombre}</h1>
		<p>{M.decoraciones.precioPorPieza(formatear(decoracion.precioCentavos, moneda))}</p>
		<ul class="bloque">
			<li>
				<FilaDeAjuste
					titulo={M.decoraciones.recetasQueLlevanTitulo}
					valor={recetasVivas.valor
						? M.decoraciones.valorRecetas(recetasVivas.valor.length)
						: undefined}
					icono={Olla}
					destino={`/decoraciones/${decoracionId}/recetas`}
				/>
			</li>
		</ul>
		<a
			class="boton-secundario"
			href={resolve(`/decoraciones/${decoracionId}/editar` as '/recetas')}
			onclick={() => sonido.reproducir('abrir')}
			><Lapiz tamano="1.25em" />{M.decoraciones.botonEditarDatos}</a
		>
		<ConfirmarEliminacion
			etiqueta={M.decoraciones.eliminarEtiqueta}
			pregunta={M.decoraciones.eliminarPregunta(decoracion.nombre)}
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
	li {
		min-width: 0;
	}
</style>
