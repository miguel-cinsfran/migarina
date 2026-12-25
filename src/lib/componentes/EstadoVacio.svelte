<script lang="ts">
	import { migaSeMuestra } from '$lib/miga/presencia';
	import Gata from './Gata.svelte';

	let { texto, conMiga = true }: { texto: string; conMiga?: boolean } = $props();
	const muestra = migaSeMuestra();
</script>

<div class="vacio">
	{#if muestra && conMiga}
		<Gata tamano="2.75rem" />
	{/if}
	<p>{texto}</p>
</div>

<style>
	.vacio {
		display: flex;
		align-items: center;
		gap: 0.8rem;
	}

	p {
		margin: 0;
		color: var(--color-text-secondary);
	}
</style>
