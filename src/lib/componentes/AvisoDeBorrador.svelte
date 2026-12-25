<script lang="ts">
	import { M } from '$lib/mensajes/ui';

	let { onEmpezarDeCero }: { onEmpezarDeCero: () => void } = $props();
</script>

<div class="aviso">
	<p>{M.borradores.avisoRecuperado}</p>
	<button type="button" class="boton-secundario" onclick={onEmpezarDeCero}
		>{M.borradores.botonEmpezarDeCero}</button
	>
</div>

<style>
	.aviso {
		display: grid;
		gap: 0.75rem;
		padding: 0.9rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-tarjeta);
		background: var(--color-surface-alt);
	}

	p {
		margin: 0;
	}
</style>
