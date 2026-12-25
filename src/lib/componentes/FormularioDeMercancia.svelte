<script lang="ts">
	import { tick } from 'svelte';
	import { guardarConNombre } from '$lib/interfaz/guardar-con-nombre';
	import { M } from '$lib/mensajes/ui';

	export interface DatosDeMercancia {
		nombre: string;
	}

	let {
		inicial,
		onGuardado,
		alFallar
	}: {
		inicial: DatosDeMercancia;
		onGuardado: (datos: DatosDeMercancia) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	let nombre = $state('');
	let arranqueAplicado = false;
	// El arranque se toma una sola vez: después el formulario es dueño de sus campos.
	$effect.pre(() => {
		if (!arranqueAplicado && inicial) {
			arranqueAplicado = true;
			nombre = inicial.nombre;
		}
	});
	let errores = $state<Record<string, string>>({});
	let referenciaNombre: HTMLInputElement;

	function validar(): DatosDeMercancia | null {
		const nuevos: Record<string, string> = {};
		if (!nombre.trim()) nuevos.nombre = M.mercancias.errorNombre;
		errores = nuevos;
		if (Object.keys(nuevos).length > 0) return null;
		return { nombre: nombre.trim() };
	}

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const datos = validar();
		if (!datos) {
			alFallar?.();
			await tick();
			referenciaNombre.focus();
			return;
		}
		if (await guardarConNombre(() => onGuardado(datos))) {
			errores.nombre = M.comun.errorNombreRepetido;
			alFallar?.();
			await tick();
			referenciaNombre?.focus();
			return;
		}
		errores = {};
		nombre = datos.nombre;
	}
</script>

<form novalidate onsubmit={guardar}>
	<div class="campos">
		<div class="campo">
			<label for="mercancia-nombre" id="mercancia-nombre-etiqueta" aria-hidden="true"
				>{M.comun.etiquetaNombre}</label
			>
			<input
				bind:this={referenciaNombre}
				id="mercancia-nombre"
				type="text"
				bind:value={nombre}
				aria-labelledby="mercancia-nombre-etiqueta"
				aria-invalid={errores.nombre ? 'true' : undefined}
				aria-describedby={errores.nombre ? 'mercancia-nombre-error' : undefined}
			/>
			{#if errores.nombre}<p id="mercancia-nombre-error" class="error">{errores.nombre}</p>{/if}
		</div>
	</div>
	<button type="submit" class="boton-principal">{M.comun.botonGuardarCambios}</button>
</form>

<style>
	form,
	.campos {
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
		transition: border-color 150ms ease;
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}

	.error {
		color: var(--color-error);
	}
</style>
