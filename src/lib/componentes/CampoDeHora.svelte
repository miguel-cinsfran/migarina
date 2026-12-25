<script lang="ts">
	let {
		etiqueta,
		identificador,
		valor,
		alCambiar
	}: {
		etiqueta: string;
		identificador: string;
		valor: string;
		alCambiar: (nuevo: string) => void;
	} = $props();

	let idEtiqueta = $derived(`${identificador}-etiqueta`);
	const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;

	function alCambiarHora(evento: Event) {
		const entrada = evento.currentTarget as HTMLInputElement;
		if (!FORMATO_HORA.test(entrada.value)) {
			entrada.value = valor;
			return;
		}
		alCambiar(entrada.value);
	}
</script>

<div class="campo">
	<label for={identificador} id={idEtiqueta} aria-hidden="true">{etiqueta}</label>
	<input
		id={identificador}
		type="time"
		value={valor}
		aria-labelledby={idEtiqueta}
		onchange={alCambiarHora}
	/>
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
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
		font: inherit;
	}
</style>
