<script lang="ts" module>
	import { MEDIDAS_DE_FABRICA, unidadesPara } from '$lib/dominio/medidas';
	import type { FamiliaUnidad, Medidas, Unidad } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';

	const nombres: Record<Unidad, string> = {
		g: M.recetas.unidades.g,
		kg: M.recetas.unidades.kg,
		ml: M.recetas.unidades.ml,
		l: M.recetas.unidades.l,
		u: M.recetas.unidades.u,
		docena: M.recetas.unidades.docena,
		taza: M.recetas.unidades.taza,
		cucharada: M.recetas.unidades.cucharada,
		cucharadita: M.recetas.unidades.cucharadita
	};
</script>

<script lang="ts">
	let {
		identificador,
		familia,
		uso = MEDIDAS_DE_FABRICA.uso,
		unidadGuardada,
		valor = $bindable<Unidad>('g')
	}: {
		identificador: string;
		familia: FamiliaUnidad | null;
		uso?: Medidas['uso'];
		unidadGuardada?: Unidad;
		valor?: Unidad;
	} = $props();

	let idEtiqueta = $derived(`${identificador}-etiqueta`);
	let opciones = $derived.by(() => {
		if (!familia) return [];
		const permitidas = unidadesPara(familia, uso);
		return unidadGuardada !== undefined && !permitidas.includes(unidadGuardada)
			? [...permitidas, unidadGuardada]
			: permitidas;
	});
</script>

<div class="campo">
	<label for={identificador} id={idEtiqueta} aria-hidden="true">{M.recetas.etiquetaUnidad}</label>
	<select id={identificador} bind:value={valor} aria-labelledby={idEtiqueta}>
		{#each opciones as opcion (opcion)}
			<option value={opcion}>{nombres[opcion]}</option>
		{/each}
	</select>
</div>

<style>
	.campo {
		display: grid;
		gap: 0.35rem;
	}
	label {
		font-weight: 600;
	}
	select {
		min-height: 44px;
		font: inherit;
	}
	select {
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		transition: border-color 150ms ease;
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}
</style>
