<script lang="ts">
	import type { Dibujo } from '$lib/dominio/dibujos';
	import DibujoDeReceta from './DibujoDeReceta.svelte';

	let { dibujo }: { dibujo: Dibujo } = $props();

	function puntos(cantidad: number, radio: number, desfase = 0) {
		return Array.from({ length: cantidad }, (_, indice) => {
			const angulo = (((indice * 360) / cantidad + desfase) * Math.PI) / 180;
			return {
				x: Number((Math.cos(angulo) * radio).toFixed(2)).toFixed(2),
				y: Number((Math.sin(angulo) * radio).toFixed(2)).toFixed(2)
			};
		});
	}

	const cuentas = puntos(16, 30);
	const huecos = puntos(16, 23.8, 11.25);
</script>

<span class="blonda" aria-hidden="true">
	<svg viewBox="-37 -37 74 74" width="96" height="96" aria-hidden="true" focusable="false">
		<circle cx="0" cy="0" r="30" fill="var(--color-accent)" />
		{#each cuentas as cuenta (cuenta.x + '-' + cuenta.y)}
			<circle cx={cuenta.x} cy={cuenta.y} r="6.4" fill="var(--color-accent)" />
		{/each}
		{#each cuentas as cuenta (cuenta.x + '-' + cuenta.y)}
			<circle cx={cuenta.x} cy={cuenta.y} r="2" fill="var(--color-surface)" />
		{/each}
		{#each huecos as hueco (hueco.x + '-' + hueco.y)}
			<circle cx={hueco.x} cy={hueco.y} r="1.2" fill="var(--color-surface)" />
		{/each}
		<circle cx="0" cy="0" r="21" fill="var(--color-surface-raised)" />
	</svg>
	<DibujoDeReceta {dibujo} tamano="40px" clase="dibujo-de-la-blonda" />
</span>

<style>
	.blonda {
		position: relative;
		display: grid;
		place-items: center;
		flex: 0 0 auto;
		width: 96px;
		height: 96px;
		color: var(--color-accent);
	}

	.blonda :global(.dibujo-de-la-blonda) {
		position: absolute;
		inset: 0;
		margin: auto;
	}
</style>
