<script lang="ts">
	let {
		etiqueta,
		importe,
		texto,
		destacado = false,
		tono = 'precio'
	}: {
		etiqueta: string;
		importe: string;
		texto?: string;
		destacado?: boolean;
		tono?: 'precio' | 'neutro';
	} = $props();

	// Los dos puntos separan la frase que se oye; a la vista ya separa la columna.
	let etiquetaVisible = $derived(etiqueta.replace(/:$/, ''));
</script>

<p class:destacado class:tono-precio={tono === 'precio'}>
	<span class="texto-encima">{texto ?? `${etiqueta} ${importe}`}</span>
	<span class="visible" aria-hidden="true">
		<span class="etiqueta">{etiquetaVisible}</span>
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
	.destacado.tono-precio .cifra {
		color: var(--color-accent-warm);
	}
	.destacado .cifra {
		font-size: 1.35rem;
		font-weight: 700;
	}
</style>
