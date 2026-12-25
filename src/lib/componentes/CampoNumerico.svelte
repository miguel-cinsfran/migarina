<script lang="ts">
	let {
		etiqueta,
		valor = $bindable(''),
		identificador,
		mensajeError = '',
		ayuda,
		teclado
	}: {
		etiqueta: string;
		valor?: string;
		identificador: string;
		mensajeError?: string;
		ayuda?: string;
		teclado: 'entero' | 'decimal';
	} = $props();

	let idMensaje = $derived(`${identificador}-error`);
	let idAyuda = $derived(`${identificador}-ayuda`);
	let idEtiqueta = $derived(`${identificador}-etiqueta`);
	let descripcion = $derived(
		[ayuda ? idAyuda : '', mensajeError ? idMensaje : ''].filter(Boolean).join(' ') || undefined
	);
</script>

<div class="campo">
	<label for={identificador} id={idEtiqueta} aria-hidden="true">{etiqueta}</label>
	<input
		id={identificador}
		type="text"
		inputmode={teclado === 'entero' ? 'numeric' : 'decimal'}
		pattern={teclado === 'entero' ? '[0-9]*' : undefined}
		bind:value={valor}
		aria-labelledby={idEtiqueta}
		aria-invalid={mensajeError ? 'true' : undefined}
		aria-describedby={descripcion}
	/>
	{#if mensajeError}
		<p id={idMensaje} class="error">{mensajeError}</p>
	{/if}
	{#if ayuda}
		<p id={idAyuda} class="ayuda" aria-hidden="true">{ayuda}</p>
	{/if}
</div>

<style>
	.campo {
		display: grid;
		gap: 0.35rem;
	}

	label {
		font-weight: 600;
	}

	input {
		min-height: 44px;
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		transition: border-color 150ms ease;
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
		font: inherit;
	}

	.error,
	.ayuda {
		margin: 0;
	}

	.error {
		color: var(--color-error);
	}

	.ayuda {
		color: var(--color-text-secondary);
	}
</style>
