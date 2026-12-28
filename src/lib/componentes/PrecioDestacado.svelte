<script lang="ts">
	let { etiqueta, importe }: { etiqueta: string; importe: string } = $props();
</script>

<p class="precio-destacado precio">
	<span class="texto-encima">{etiqueta} {importe}</span>
	<span class="etiqueta" aria-hidden="true">{etiqueta}</span>
	<span class="cifra importe" aria-hidden="true">{importe}</span>
</p>

<style>
	.precio-destacado {
		position: relative;
		display: grid;
		gap: 0.15rem;
		margin: 0;
	}
	.precio-destacado .etiqueta {
		color: var(--color-text-secondary);
		font-size: 0.9rem;
		font-weight: 600;
	}
	.precio-destacado .importe {
		color: var(--color-accent-warm);
		font-size: 2.25rem;
		font-weight: 700;
		line-height: 1.15;
	}
</style>
