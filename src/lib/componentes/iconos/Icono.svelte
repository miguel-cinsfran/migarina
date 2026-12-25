<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		tamano = '1.5em',
		clase = '',
		gesto,
		trazos
	}: {
		tamano?: string;
		clase?: string;
		gesto: string;
		trazos: Snippet;
	} = $props();
</script>

<svg
	xmlns="http://www.w3.org/2000/svg"
	width={tamano}
	height={tamano}
	viewBox="0 0 256 256"
	fill="currentColor"
	aria-hidden="true"
	class={clase}
	data-gesto={gesto}
>
	{@render trazos()}
</svg>
