<script lang="ts">
	import { fade } from 'svelte/transition';
	import { limpiarAvisoVisible, obtenerAvisoVisible } from '$lib/a11y/avisar.svelte';
	import { hayMovimiento } from '$lib/aspecto/movimiento';

	const duracion = hayMovimiento() ? 150 : 0;
	let aviso = $derived(obtenerAvisoVisible());

	$effect(() => {
		const actual = aviso;
		if (!actual) return;
		const plazo = setTimeout(() => limpiarAvisoVisible(), actual.tipo === 'error' ? 8000 : 4000);
		return () => clearTimeout(plazo);
	});
</script>

{#if aviso}
	<p
		class="aviso"
		class:error={aviso.tipo === 'error'}
		aria-hidden="true"
		transition:fade={{ duration: duracion }}
	>
		{aviso.mensaje}
	</p>
{/if}

<style>
	.aviso {
		position: fixed;
		inset-inline: 0;
		bottom: calc(max(var(--alto-barra-pestanas, 0px), env(safe-area-inset-bottom)) + 0.75rem);
		z-index: 20;
		width: calc(100% - 2rem);
		max-width: 32rem;
		margin-inline: auto;
		padding: 0.75rem 1rem;
		border: 2px solid var(--color-exito);
		border-radius: var(--radio-tarjeta);
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
		pointer-events: none;
	}

	.aviso.error {
		border-color: var(--color-error);
	}
</style>
