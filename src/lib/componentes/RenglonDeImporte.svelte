<script lang="ts">
	let {
		etiqueta,
		importe,
		texto,
		destacado = false
	}: {
		etiqueta: string;
		importe: string;
		texto?: string;
		destacado?: boolean;
	} = $props();
</script>

<p class:destacado>
	<span class="texto-encima">{texto ?? `${etiqueta} ${importe}`}</span>
	<span class="visible" aria-hidden="true">
		<span class="etiqueta">{etiqueta}</span>
		<span class="cifra">{importe}</span>
	</span>
</p>

<style>
	p {
		position: relative;
		margin: 0;
	}
	.visible {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.15rem 0.75rem;
	}
	.etiqueta {
		min-width: 0;
	}
	.cifra {
		flex-shrink: 0;
		margin-left: auto;
		text-align: right;
	}
	.destacado .etiqueta {
		font-weight: 600;
	}
	.destacado .cifra {
		color: var(--color-accent-warm);
		font-size: 1.35rem;
		font-weight: 700;
	}
</style>
