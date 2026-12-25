<script lang="ts" generics="T">
	import { onDestroy, type Snippet } from 'svelte';
	import { anunciarPolite } from '$lib/a11y/live-region';
	import { coincide } from '$lib/dominio/buscar';

	let {
		elementos,
		nombreDe,
		etiqueta,
		cantidad,
		sinResultados,
		identificador,
		lista
	}: {
		elementos: T[];
		nombreDe: (elemento: T) => string;
		etiqueta: string;
		cantidad: (n: number) => string;
		sinResultados: (consulta: string) => string;
		identificador: string;
		lista: Snippet<[T[]]>;
	} = $props();

	let consulta = $state('');
	let temporizador: ReturnType<typeof setTimeout> | undefined;

	let conBuscador = $derived(elementos.length > 8);
	let filtrados = $derived(elementos.filter((elemento) => coincide(nombreDe(elemento), consulta)));
	let idEtiqueta = $derived(`${identificador}-etiqueta`);
	let texto = $derived(consulta.trim());

	function alEscribir() {
		if (temporizador !== undefined) clearTimeout(temporizador);
		temporizador = setTimeout(() => {
			if (texto === '') return;
			anunciarPolite(filtrados.length > 0 ? cantidad(filtrados.length) : sinResultados(texto));
		}, 700);
	}

	onDestroy(() => {
		if (temporizador !== undefined) clearTimeout(temporizador);
	});
</script>

{#if conBuscador}
	<div class="buscador">
		<label for={identificador} id={idEtiqueta} aria-hidden="true">{etiqueta}</label>
		<input
			id={identificador}
			type="search"
			enterkeyhint="search"
			bind:value={consulta}
			oninput={alEscribir}
			aria-labelledby={idEtiqueta}
		/>
	</div>
{/if}

{#if conBuscador && texto !== '' && filtrados.length === 0}
	<p>{sinResultados(texto)}</p>
{:else}
	{@render lista(filtrados)}
{/if}

<style>
	.buscador {
		display: grid;
		gap: 0.35rem;
	}

	label {
		font-weight: 600;
	}

	input {
		min-height: 44px;
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		transition: border-color 150ms ease;
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
		font: inherit;
	}

	p {
		margin: 0;
	}
</style>
