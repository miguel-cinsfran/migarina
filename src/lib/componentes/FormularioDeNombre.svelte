<script lang="ts">
	import { tick } from 'svelte';
	import { guardarConNombre } from '$lib/interfaz/guardar-con-nombre';
	import { M } from '$lib/mensajes/ui';

	let {
		etiqueta,
		inicial,
		textoBoton,
		onGuardado,
		alFallar,
		identificador
	}: {
		etiqueta: string;
		inicial: string;
		textoBoton: string;
		onGuardado: (nombre: string) => void | Promise<void>;
		alFallar?: () => void;
		identificador: string;
	} = $props();

	let valor = $state('');
	let arranqueAplicado = $state(false);
	// El nombre inicial puede llegar después del montaje, con el dato ya cargado.
	$effect.pre(() => {
		if (!arranqueAplicado && inicial) {
			arranqueAplicado = true;
			valor = inicial;
		}
	});
	let error = $state('');
	let referencia: HTMLInputElement;
	let errorId = $derived(`${identificador}-error`);
	let etiquetaId = $derived(`${identificador}-etiqueta`);

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const nombre = valor.trim();
		if (!nombre) {
			error = M.ingredientes.errorNombreVacio;
			alFallar?.();
			await tick();
			referencia.focus();
			return;
		}
		if (await guardarConNombre(() => onGuardado(nombre))) {
			error = M.comun.errorNombreRepetido;
			alFallar?.();
			await tick();
			referencia?.focus();
			return;
		}
		error = '';
		valor = nombre;
	}
</script>

<form novalidate onsubmit={guardar}>
	<div class="campo">
		<label for={identificador} id={etiquetaId} aria-hidden="true">{etiqueta}</label>
		<input
			bind:this={referencia}
			id={identificador}
			type="text"
			bind:value={valor}
			aria-labelledby={etiquetaId}
			aria-invalid={error ? 'true' : undefined}
			aria-describedby={error ? errorId : undefined}
		/>
		{#if error}<p id={errorId} class="error">{error}</p>{/if}
	</div>
	<button type="submit" class="boton-principal">{textoBoton}</button>
</form>

<style>
	form {
		display: grid;
		gap: 1rem;
	}

	p {
		margin: 0;
	}

	.campo {
		display: grid;
		gap: 0.35rem;
	}

	label {
		font-weight: 600;
	}

	input {
		min-height: 44px;
		font: inherit;
	}

	input {
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}

	.error {
		color: var(--color-error);
	}
</style>
