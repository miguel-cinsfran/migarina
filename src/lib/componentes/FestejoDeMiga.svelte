<script lang="ts">
	import { fade } from 'svelte/transition';
	import { hayMovimiento } from '$lib/aspecto/movimiento';
	import Gata from '$lib/componentes/Gata.svelte';
	import { estaFestejando } from '$lib/miga/festejo.svelte';
	import { AJUSTES } from '$lib/preferencias/ajustes';

	const duracion = hayMovimiento() ? 150 : 0;
	let quieta = $derived(estaFestejando() && AJUSTES.miga.movimiento.leer() === 'quieta');
</script>

{#if estaFestejando()}
	<div class="festejo" aria-hidden="true" transition:fade={{ duration: duracion }}>
		<div class="medallon">
			<Gata tamano="8rem" gesto="saltar" accesorio={null} {quieta} />
		</div>
	</div>
{/if}

<style>
	.festejo {
		position: fixed;
		inset: 0;
		z-index: 15;
		display: grid;
		place-items: center;
		pointer-events: none;
	}

	.medallon {
		width: 10rem;
		height: 10rem;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: var(--color-surface-raised);
		border: 2px solid var(--color-borde-fuerte);
	}

	:global(:root[data-movimiento='quieto']) .festejo {
		display: none;
	}
</style>
