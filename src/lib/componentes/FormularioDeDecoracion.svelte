<script lang="ts">
	import { tick } from 'svelte';
	import type { DatosDeDecoracion } from '$lib/datos/consultas';
	import { interpretarMonto } from '$lib/dominio/entrada';
	import type { Moneda } from '$lib/dominio/tipos';
	import { guardarConNombre } from '$lib/interfaz/guardar-con-nombre';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';
	import Mas from './iconos/Mas.svelte';

	let {
		moneda,
		inicial,
		textoBoton,
		onGuardado,
		alFallar,
		identificador
	}: {
		moneda: Moneda;
		inicial?: DatosDeDecoracion;
		textoBoton: string;
		onGuardado: (datos: DatosDeDecoracion) => void | Promise<void>;
		alFallar?: () => void;
		identificador: string;
	} = $props();

	let nombre = $state('');
	let precio = $state('');
	let errorNombre = $state('');
	let errorPrecio = $state('');
	let arranqueAplicado = false;

	// El arranque se toma una sola vez: después el formulario es dueño de sus campos.
	$effect.pre(() => {
		if (!arranqueAplicado && inicial) {
			arranqueAplicado = true;
			nombre = inicial.nombre;
			precio = (inicial.precioCentavos / 10 ** moneda.decimales).toFixed(moneda.decimales);
		}
	});

	let nombreId = $derived(`${identificador}-nombre`);
	let precioId = $derived(`${identificador}-precio`);
	let nombreEtiquetaId = $derived(`${nombreId}-etiqueta`);
	let errorNombreId = $derived(`${nombreId}-error`);

	async function enfocar(id: string) {
		await tick();
		document.getElementById(id)?.focus();
	}

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const nombreRecortado = nombre.trim();
		const precioCentavos = interpretarMonto(precio, moneda.decimales);
		errorNombre = nombreRecortado ? '' : M.decoraciones.errorNombre;
		errorPrecio = precioCentavos === null ? M.comun.errorPrecioValido : '';
		if (errorNombre || errorPrecio) {
			alFallar?.();
			await enfocar(errorNombre ? nombreId : precioId);
			return;
		}
		const datos: DatosDeDecoracion = { nombre: nombreRecortado, precioCentavos: precioCentavos! };
		if (await guardarConNombre(() => onGuardado(datos))) {
			errorNombre = M.comun.errorNombreRepetido;
			alFallar?.();
			await enfocar(nombreId);
			return;
		}
		errorNombre = '';
		errorPrecio = '';
		if (inicial) {
			// En edición los campos conservan lo guardado y el foco no se mueve.
			nombre = datos.nombre;
			precio = (datos.precioCentavos / 10 ** moneda.decimales).toFixed(moneda.decimales);
		} else {
			nombre = '';
			precio = '';
			await enfocar(nombreId);
		}
	}
</script>

<form novalidate onsubmit={guardar}>
	<div class="campos">
		<div class="campo">
			<label for={nombreId} id={nombreEtiquetaId} aria-hidden="true">{M.comun.etiquetaNombre}</label
			>
			<input
				id={nombreId}
				type="text"
				bind:value={nombre}
				aria-labelledby={nombreEtiquetaId}
				aria-invalid={errorNombre ? 'true' : undefined}
				aria-describedby={errorNombre ? errorNombreId : undefined}
			/>
			{#if errorNombre}<p id={errorNombreId} class="error">{errorNombre}</p>{/if}
		</div>
		<CampoNumerico
			etiqueta={M.decoraciones.etiquetaPrecio}
			identificador={precioId}
			teclado="decimal"
			bind:valor={precio}
			mensajeError={errorPrecio}
		/>
	</div>
	<button type="submit" class="boton-principal"
		>{#if !inicial}<Mas tamano="1.25em" />{/if}{textoBoton}</button
	>
</form>

<style>
	form,
	.campos,
	.campo {
		display: grid;
		gap: 0.75rem;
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
	p {
		margin: 0;
	}
	.error {
		color: var(--color-error);
	}
</style>
