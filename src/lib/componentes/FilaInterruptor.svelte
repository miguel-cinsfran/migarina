<script lang="ts">
	import { M } from '$lib/mensajes/ui';
	import Interruptor from './Interruptor.svelte';

	let {
		nombre,
		activado,
		alCambiar,
		detalle
	}: {
		nombre: string;
		activado: boolean;
		alCambiar: (valor: boolean) => void;
		detalle?: string;
	} = $props();

	const uid = $props.id();
	const idDetalle = `${uid}-detalle`;
</script>

<button
	type="button"
	role="switch"
	class="fila"
	aria-label={nombre}
	aria-checked={activado}
	aria-describedby={detalle ? idDetalle : undefined}
	onclick={() => alCambiar(!activado)}
>
	<span class="izquierda">
		<span class="nombre">{nombre}</span>
		{#if detalle}
			<span id={idDetalle} class="detalle" aria-hidden="true">{detalle}</span>
		{/if}
	</span>
	<span class="derecha">
		<span class="estado" aria-hidden="true">
			{activado ? M.ajustes.interruptor.activado : M.ajustes.interruptor.desactivado}
		</span>
		<Interruptor {activado} />
	</span>
</button>

<style>
	.fila {
		display: flex;
		flex-wrap: wrap;
		min-height: 44px;
		width: 100%;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.65rem 0.85rem;
		border-radius: 0;
		background: transparent;
		color: var(--color-text-primary);
		font: inherit;
		text-align: left;
	}

	.izquierda {
		display: grid;
		flex: 1 1 10rem;
		min-width: 0;
		gap: 0.15rem;
		overflow-wrap: break-word;
	}

	.nombre {
		font-weight: 600;
	}

	.detalle {
		color: var(--color-text-secondary);
		font-size: 0.9375rem;
		text-wrap: pretty;
	}

	.derecha {
		display: flex;
		flex-shrink: 0;
		align-items: center;
		gap: 0.6rem;
	}

	.estado {
		color: var(--color-text-secondary);
		text-wrap: pretty;
	}

	/* El anillo se dibuja hacia adentro para no salirse del bloque. */
	.fila:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: -2px;
	}
</style>
