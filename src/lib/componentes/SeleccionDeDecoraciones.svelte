<script lang="ts">
	import { resolve } from '$app/paths';
	import type { DecoracionGuardada } from '$lib/datos/db';
	import { formatear } from '$lib/dominio/dinero';
	import type { Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import RenglonesDeFila from './RenglonesDeFila.svelte';
	import Mas from './iconos/Mas.svelte';

	let {
		decoraciones,
		marcadas,
		moneda,
		onCambiar,
		alFallar
	}: {
		decoraciones: DecoracionGuardada[];
		marcadas: string[];
		moneda: Moneda;
		onCambiar: (decoracionId: string, marcada: boolean) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	async function cambiar(decoracionId: string, evento: Event) {
		const marcada = (evento.currentTarget as HTMLInputElement).checked;
		try {
			await onCambiar(decoracionId, marcada);
		} catch {
			alFallar?.();
		}
	}

	function idDe(decoracionId: string) {
		return `decoracion-${decoracionId}`;
	}
</script>

<section aria-labelledby="extras-guardados">
	<h2 id="extras-guardados">{M.recetas.guardadosTitulo}</h2>
	{#if decoraciones.length === 0}
		<p>{M.recetas.sinExtrasGuardados}</p>
	{:else}
		<ul class="bloque">
			{#each decoraciones as decoracion (decoracion.id)}
				<li class="fila-de-casilla">
					<input
						id={idDe(decoracion.id)}
						type="checkbox"
						checked={marcadas.includes(decoracion.id)}
						onchange={(evento) => cambiar(decoracion.id, evento)}
					/>
					<label for={idDe(decoracion.id)}>
						<span class="texto-encima"
							>{M.decoraciones.ficha(
								decoracion.nombre,
								formatear(decoracion.precioCentavos, moneda)
							)}</span
						>
						<span class="visible" aria-hidden="true">
							<RenglonesDeFila
								texto={decoracion.nombre}
								importe={{
									valor: formatear(decoracion.precioCentavos, moneda),
									nota: M.renglones.porPieza
								}}
							/>
						</span>
					</label>
				</li>
			{/each}
		</ul>
	{/if}
	<a
		class="boton-secundario"
		href={resolve('/decoraciones/nueva')}
		onclick={() => sonido.reproducir('abrir')}
		><Mas tamano="1.25em" />{M.recetas.botonGuardarExtraNuevo}</a
	>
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
	label {
		position: relative;
		flex: 1;
		min-width: 0;
	}
	.visible {
		display: flex;
		flex: 1;
		min-width: 0;
	}
</style>
