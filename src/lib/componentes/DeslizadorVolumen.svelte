<script lang="ts">
	import { M } from '$lib/mensajes/ui';

	let {
		nombre,
		valor,
		alSoltar
	}: {
		nombre: string;
		valor: number;
		alSoltar: (valor: number) => void;
	} = $props();

	function nivel(actual: number): number {
		return Math.round((actual * 100) / 10) * 10;
	}

	let porcentaje = $derived(nivel(valor));

	function alMover(evento: Event) {
		porcentaje = Number((evento.currentTarget as HTMLInputElement).value);
	}

	function alTerminar(evento: Event) {
		const nuevo = Number((evento.currentTarget as HTMLInputElement).value);
		porcentaje = nuevo;
		alSoltar(nuevo / 100);
	}
</script>

<div class="ajuste">
	<div class="encabezado" aria-hidden="true">
		<span class="nombre">{nombre}</span>
		<span class="valor">{M.ajustes.volumen.valor(porcentaje)}</span>
	</div>
	<input
		type="range"
		min="0"
		max="100"
		step="10"
		value={porcentaje}
		aria-label={nombre}
		aria-valuetext={M.ajustes.volumen.valor(porcentaje)}
		oninput={alMover}
		onchange={alTerminar}
	/>
</div>

<style>
	.ajuste {
		display: grid;
		gap: 0.5rem;
		padding: 0.65rem 0.85rem;
	}

	.encabezado {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.nombre {
		font-weight: 600;
	}

	.valor {
		color: var(--color-text-secondary);
		font-variant-numeric: tabular-nums;
	}

	input {
		width: 100%;
		min-height: 44px;
		margin: 0;
		accent-color: var(--color-accent);
	}
</style>
