<script lang="ts">
	let { activado }: { activado: boolean } = $props();
</script>

<span class="pista" class:activado aria-hidden="true">
	<span class="circulo"></span>
</span>

<style>
	.pista {
		display: inline-flex;
		align-items: center;
		width: 3rem;
		height: 1.75rem;
		padding: 0.1875rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: 999px;
		background: var(--color-surface-alt);
	}

	.circulo {
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 50%;
		background: var(--color-text-secondary);
	}

	.pista.activado {
		border-color: var(--color-accent);
		background: var(--color-accent);
	}

	.pista.activado .circulo {
		background: var(--color-surface-raised);
		transform: translateX(1.25rem);
	}

	:global(:root[data-movimiento='activo']) .circulo {
		transition: transform var(--duracion-toque) var(--curva-respuesta);
	}
</style>
