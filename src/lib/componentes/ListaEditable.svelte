<script lang="ts" generics="T">
	import { tick, type Snippet } from 'svelte';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import ConfirmarEliminacion from './ConfirmarEliminacion.svelte';
	import RenglonesDeFila, { type PartesDeRenglones } from './RenglonesDeFila.svelte';
	import Equis from './iconos/Equis.svelte';
	import Lapiz from './iconos/Lapiz.svelte';

	type Elemento = T & { id: string };

	let {
		elementos,
		textoDe,
		partesDe,
		nombreQuitar,
		alAbrir,
		alQuitar,
		alVacia,
		formulario,
		pregunta,
		puedeQuitar = true
	}: {
		elementos: Elemento[];
		textoDe: (elemento: Elemento) => string;
		partesDe: (elemento: Elemento) => PartesDeRenglones;
		nombreQuitar: (elemento: Elemento) => string;
		alAbrir: (elemento: Elemento) => string | Promise<string>;
		alQuitar: (elemento: Elemento) => void | Promise<void>;
		alVacia: () => void;
		formulario: Snippet<[Elemento, () => void, () => void]>;
		pregunta?: (elemento: Elemento) => string;
		puedeQuitar?: boolean;
	} = $props();

	let abiertoId = $state<string | null>(null);
	let botones: Record<string, HTMLButtonElement | undefined> = $state({});
	let preguntaAbierta = $state(false);

	async function cerrar(id: string, conCancelar = false) {
		if (abiertoId === null) return;
		if (conCancelar) sonido.reproducir('cancelar');
		abiertoId = null;
		preguntaAbierta = false;
		await tick();
		botones[id]?.focus();
	}

	function cancelar(id: string) {
		return cerrar(id, true);
	}

	async function abrir(elemento: Elemento) {
		if (abiertoId === elemento.id) {
			await cancelar(elemento.id);
			return;
		}
		sonido.reproducir('abrir');
		abiertoId = elemento.id;
		preguntaAbierta = false;
		const campo = await alAbrir(elemento);
		await tick();
		document.getElementById(campo)?.focus();
	}

	// Con la pregunta abierta, el atrás la cierra primero; el siguiente cierra el renglón.
	$effect(() => {
		if (abiertoId === null) return;
		const id = abiertoId;
		function alVolver(evento: Event) {
			if (evento.defaultPrevented || preguntaAbierta) return;
			evento.preventDefault();
			void cancelar(id);
		}
		window.addEventListener('volveratras', alVolver);
		return () => window.removeEventListener('volveratras', alVolver);
	});

	async function quitar(elemento: Elemento, indice: number) {
		abiertoId = null;
		preguntaAbierta = false;
		await alQuitar(elemento);
		await tick();
		const siguiente = elementos[indice] ?? elementos[indice - 1];
		if (siguiente) botones[siguiente.id]?.focus();
		else alVacia();
	}
</script>

{#if elementos.length > 0}
	<ul class="bloque">
		{#each elementos as elemento, indice (elemento.id)}
			<li>
				<button
					bind:this={botones[elemento.id]}
					type="button"
					class="fila"
					aria-label={textoDe(elemento)}
					aria-expanded={abiertoId === elemento.id}
					onclick={() => abrir(elemento)}
				>
					<RenglonesDeFila {...partesDe(elemento)} />
					<Lapiz tamano="1.25em" />
				</button>
				{#if abiertoId === elemento.id}
					<div class="contenido">
						{@render formulario(
							elemento,
							() => cancelar(elemento.id),
							() => cerrar(elemento.id)
						)}
						{#if puedeQuitar}
							{#if pregunta}
								<ConfirmarEliminacion
									etiqueta={M.comun.botonQuitar}
									etiquetaAccesible={nombreQuitar(elemento)}
									pregunta={pregunta(elemento)}
									bind:abierta={preguntaAbierta}
									onEliminar={() => quitar(elemento, indice)}
								/>
							{:else}
								<button
									type="button"
									class="boton-secundario"
									aria-label={nombreQuitar(elemento)}
									onclick={() => quitar(elemento, indice)}
								>
									<Equis tamano="1.25em" />{M.comun.botonQuitar}
								</button>
							{/if}
						{/if}
					</div>
				{/if}
			</li>
		{/each}
	</ul>
{/if}

<style>
	li {
		display: grid;
		line-height: 1.45;
	}

	/* Misma fila que FilaDeLista: alto, relleno y hundido al tocar. */
	.fila {
		display: flex;
		min-height: 56px;
		width: 100%;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.7rem 0.9rem;
		border: 0;
		background: transparent;
		color: var(--color-text-primary);
		font: inherit;
		text-align: left;
		line-height: 1.45;
	}

	.fila:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}

	.contenido {
		display: grid;
		gap: 0.75rem;
		padding: 0 0.9rem 0.9rem;
	}
</style>
