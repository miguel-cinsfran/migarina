<script lang="ts">
	let {
		leyenda,
		nombre,
		opciones,
		valor = $bindable(''),
		alCambiar
	}: {
		leyenda: string;
		nombre: string;
		opciones: { valor: string; etiqueta: string; descripcion?: string }[];
		valor?: string;
		alCambiar?: (nuevo: string) => void;
	} = $props();

	// El id une al radio con su etiqueta hermana: la etiqueta no envuelve
	// al control para que el lector no la lea dos veces. La descripcion va
	// oculta al lector directo y sigue en aria-describedby.
	function idDe(valorOpcion: string): string {
		return `${nombre}-${valorOpcion}`;
	}

	function descripcionIdDe(valorOpcion: string): string {
		return `${nombre}-${valorOpcion}-descripcion`;
	}
</script>

<fieldset>
	<legend>{leyenda}</legend>
	{#each opciones as opcion (opcion.valor)}
		<div class="opcion">
			<input
				id={idDe(opcion.valor)}
				class="entrada"
				type="radio"
				name={nombre}
				value={opcion.valor}
				aria-describedby={opcion.descripcion ? descripcionIdDe(opcion.valor) : undefined}
				bind:group={valor}
				onchange={(evento) => alCambiar?.((evento.currentTarget as HTMLInputElement).value)}
			/>
			<label class="etiqueta" for={idDe(opcion.valor)}>{opcion.etiqueta}</label>
			{#if opcion.descripcion}
				<p
					id={descripcionIdDe(opcion.valor)}
					class="descripcion"
					aria-hidden="true"
					onclick={() => document.getElementById(idDe(opcion.valor))?.click()}
				>
					{opcion.descripcion}
				</p>
			{/if}
		</div>
	{/each}
</fieldset>

<style>
	fieldset {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		margin-bottom: 0.5rem;
		padding: 0;
		font-weight: 600;
	}

	.opcion {
		display: grid;
		grid-template-columns: auto 1fr;
		column-gap: 0.6rem;
		align-items: center;
		position: relative;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-raised);
		padding: 0.25rem 0.7rem 0.25rem 0.25rem;
	}

	/* El radio queda a la vista: es el nodo que enfoca el lector al
	   explorar, y su area de toque es la suya, no la de la etiqueta. Queda
	   sobre el estirado de la etiqueta para seguir pulsable directo. */
	.entrada {
		grid-row: span 2;
		position: relative;
		z-index: 1;
	}

	/* Una sola caja: la etiqueta estira su seudoelemento a toda la
	   caja para que tocar cualquier parte marque la opcion, sin
	   envolver el control. */
	.etiqueta {
		display: flex;
		align-items: center;
		align-self: stretch;
		min-height: 44px;
		color: var(--color-text-primary);
	}

	.etiqueta::before {
		content: '';
		position: absolute;
		inset: 0;
	}

	.descripcion {
		grid-column: 2;
		margin: 0;
		color: var(--color-text-secondary);
		font-size: 0.9375rem;
	}

	.opcion:has(.descripcion) {
		padding-bottom: 0.7rem;
	}

	/* La elegida se nota por la forma, borde grueso y negrita, no por el
	   color solo. */
	.opcion:has(.entrada:checked) {
		border: 2px solid var(--color-accent);
	}

	.opcion:has(.entrada:checked) .etiqueta {
		color: var(--color-accent);
		font-weight: 700;
	}

	.entrada:focus-visible {
		outline: 2px solid var(--color-accent);
		outline-offset: 2px;
	}
</style>
