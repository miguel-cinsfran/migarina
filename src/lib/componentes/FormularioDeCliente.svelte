<script lang="ts">
	import { tick } from 'svelte';
	import type { DatosDeCliente } from '$lib/datos/consultas';
	import { PAISES, type CodigoPais } from '$lib/dominio/telefonos';
	import { guardarConNombre } from '$lib/interfaz/guardar-con-nombre';
	import { M } from '$lib/mensajes/ui';

	let {
		titulo,
		textoBoton,
		inicial,
		onGuardado,
		alFallar,
		identificador,
		conPais = false,
		paisInicial = 'MX'
	}: {
		titulo?: string;
		textoBoton: string;
		inicial?: DatosDeCliente;
		onGuardado: (datos: DatosDeCliente) => void | Promise<void>;
		alFallar?: () => void;
		identificador: string;
		conPais?: boolean;
		paisInicial?: CodigoPais;
	} = $props();

	let nombre = $state('');
	let telefono = $state('');
	let pais = $state<CodigoPais>('MX');
	const paises = Object.values(PAISES);
	let arranqueAplicado = false;
	// El arranque se toma una sola vez: después el formulario es dueño de sus campos.
	$effect.pre(() => {
		if (!arranqueAplicado) {
			arranqueAplicado = true;
			nombre = inicial?.nombre ?? '';
			telefono = inicial?.telefono ?? '';
			pais = inicial?.pais ?? paisInicial;
		}
	});
	let errorNombre = $state('');
	let referenciaNombre: HTMLInputElement;
	let nombreId = $derived(`${identificador}-nombre`);
	let telefonoId = $derived(`${identificador}-telefono`);
	let nombreEtiquetaId = $derived(`${nombreId}-etiqueta`);
	let telefonoEtiquetaId = $derived(`${telefonoId}-etiqueta`);
	let paisId = $derived(`${identificador}-pais`);
	let paisEtiquetaId = $derived(`${paisId}-etiqueta`);
	let errorId = $derived(`${identificador}-nombre-error`);
	let tituloId = $derived(`${identificador}-titulo`);

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const datos = {
			nombre: nombre.trim(),
			telefono: telefono.trim(),
			...(conPais ? { pais } : {})
		};
		if (!datos.nombre) {
			errorNombre = M.clientes.errorNombre;
			alFallar?.();
			await tick();
			referenciaNombre.focus();
			return;
		}
		if (await guardarConNombre(() => onGuardado(datos))) {
			errorNombre = M.comun.errorNombreRepetido;
			alFallar?.();
			await tick();
			referenciaNombre?.focus();
			return;
		}
		if (!referenciaNombre?.isConnected) return;
		errorNombre = '';
		if (inicial) {
			// En edición los campos conservan lo guardado y el foco no se mueve.
			nombre = datos.nombre;
			telefono = datos.telefono;
		} else {
			nombre = '';
			telefono = '';
			await tick();
			referenciaNombre?.focus();
		}
	}
</script>

<form novalidate onsubmit={guardar} aria-labelledby={titulo ? tituloId : undefined}>
	{#if titulo}<h2 id={tituloId}>{titulo}</h2>{/if}
	<div class="campos">
		<div class="campo">
			<label for={nombreId} id={nombreEtiquetaId} aria-hidden="true">{M.comun.etiquetaNombre}</label
			>
			<input
				bind:this={referenciaNombre}
				id={nombreId}
				type="text"
				bind:value={nombre}
				aria-labelledby={nombreEtiquetaId}
				aria-invalid={errorNombre ? 'true' : undefined}
				aria-describedby={errorNombre ? errorId : undefined}
			/>
			{#if errorNombre}<p id={errorId} class="error">{errorNombre}</p>{/if}
		</div>
		<div class="campo">
			<label for={telefonoId} id={telefonoEtiquetaId} aria-hidden="true"
				>{M.clientes.etiquetaTelefono}</label
			>
			<input
				id={telefonoId}
				type="tel"
				inputmode="tel"
				autocomplete="off"
				bind:value={telefono}
				aria-labelledby={telefonoEtiquetaId}
			/>
		</div>
		{#if conPais}
			<div class="campo">
				<label for={paisId} id={paisEtiquetaId} aria-hidden="true">{M.clientes.etiquetaPais}</label>
				<select id={paisId} bind:value={pais} aria-labelledby={paisEtiquetaId}>
					{#each paises as opcion (opcion.codigo)}
						<option value={opcion.codigo}>{opcion.nombre}</option>
					{/each}
				</select>
			</div>
		{/if}
	</div>
	<button type="submit" class="boton-principal">{textoBoton}</button>
</form>

<style>
	form,
	.campos {
		display: grid;
		gap: 1rem;
	}

	h2,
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

	input,
	select {
		min-height: 44px;
		font: inherit;
	}

	input,
	select {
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
