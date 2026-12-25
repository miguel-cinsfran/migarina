<script lang="ts">
	import { M } from '$lib/mensajes/ui';

	let {
		alAbrir,
		titulo = $bindable<HTMLHeadingElement | undefined>(undefined)
	}: {
		alAbrir: () => void | Promise<void>;
		titulo?: HTMLHeadingElement | undefined;
	} = $props();
</script>

<div class="permiso">
	<h3 tabindex="-1" bind:this={titulo}>{M.actualizaciones.permisoTitulo}</h3>
	<p>{M.actualizaciones.permisoDetalle}</p>
	<button type="button" class="boton-principal" onclick={() => alAbrir()}>
		{M.actualizaciones.botonPermiso}
	</button>
</div>

<style>
	.permiso {
		display: grid;
		gap: 0.75rem;
		padding: 1rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-tarjeta);
		background: var(--color-surface-raised);
	}

	h3,
	p {
		margin: 0;
	}
</style>
