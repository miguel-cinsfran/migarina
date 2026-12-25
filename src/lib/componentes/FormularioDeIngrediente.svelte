<script lang="ts">
	import { tick } from 'svelte';
	import { BorradorDeFormulario } from '$lib/borradores/borrador-de-formulario.svelte';
	import type { CamposDeBorrador } from '$lib/borradores/borrador';
	import { interpretarCantidad, interpretarMonto } from '$lib/dominio/entrada';
	import type { DatosDeIngrediente } from '$lib/datos/consultas';
	import type { FamiliaUnidad, Moneda } from '$lib/dominio/tipos';
	import { guardarConNombre } from '$lib/interfaz/guardar-con-nombre';
	import { unidadBaseDe } from '$lib/interfaz/unidades';
	import { M } from '$lib/mensajes/ui';
	import AvisoDeBorrador from './AvisoDeBorrador.svelte';
	import CampoNumerico from './CampoNumerico.svelte';
	import Mas from './iconos/Mas.svelte';

	let {
		moneda,
		onGuardado,
		alFallar,
		mostrarTitulo = true,
		borrador
	}: {
		moneda: Moneda;
		onGuardado: (datos: DatosDeIngrediente) => void | Promise<void>;
		alFallar?: () => void;
		mostrarTitulo?: boolean;
		borrador?: string;
	} = $props();

	let nombre = $state('');
	let familia = $state<FamiliaUnidad>('peso');
	let cantidad = $state('');
	let precio = $state('');
	let errores = $state<Record<string, string>>({});
	let guardando = $state(false);
	let referenciaNombre: HTMLInputElement;

	const borradorDeFormulario = new BorradorDeFormulario({
		nombre: () => borrador,
		leer: () => ({ nombre, familia, cantidad, precio }),
		escribir: (campos: CamposDeBorrador) => {
			nombre = campos.nombre ?? '';
			familia =
				campos.familia === 'peso' || campos.familia === 'volumen' || campos.familia === 'conteo'
					? campos.familia
					: 'peso';
			cantidad = campos.cantidad ?? '';
			precio = campos.precio ?? '';
		}
	});

	$effect.pre(() => {
		borradorDeFormulario.iniciar();
	});

	function empezarDeCero() {
		errores = {};
		void borradorDeFormulario.empezarDeCero(() => referenciaNombre?.focus());
	}

	function validar(): DatosDeIngrediente | null {
		const nuevos: Record<string, string> = {};
		const cantidadBase = interpretarCantidad(cantidad);
		const precioCentavos = interpretarMonto(precio, moneda.decimales);
		if (!nombre.trim()) nuevos.nombre = M.ingredientes.errorNombre;
		if (cantidadBase === null) nuevos.cantidad = M.comun.errorCantidadPositiva;
		if (precioCentavos === null) nuevos.precio = M.comun.errorPrecioValido;
		errores = nuevos;
		if (Object.keys(nuevos).length > 0 || cantidadBase === null || precioCentavos === null)
			return null;
		return { nombre: nombre.trim(), familia, cantidadBase, precioCentavos };
	}

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const datos = validar();
		if (!datos) {
			alFallar?.();
			await tick();
			if (errores.nombre) referenciaNombre.focus();
			else if (errores.cantidad) document.getElementById('cantidad')?.focus();
			else document.getElementById('precio')?.focus();
			return;
		}

		guardando = true;
		try {
			if (await guardarConNombre(() => onGuardado(datos))) {
				errores = { nombre: M.comun.errorNombreRepetido };
				alFallar?.();
				await tick();
				referenciaNombre?.focus();
				return;
			}
			if (!referenciaNombre?.isConnected) return;
			nombre = '';
			familia = 'peso';
			cantidad = '';
			precio = '';
			errores = {};
			void borradorDeFormulario.alGuardar();
			await tick();
			referenciaNombre?.focus();
		} finally {
			guardando = false;
		}
	}
</script>

<form
	novalidate
	onsubmit={guardar}
	aria-labelledby={mostrarTitulo ? 'alta-de-ingrediente' : undefined}
	aria-label={mostrarTitulo ? undefined : M.ingredientes.formTitulo}
>
	{#if mostrarTitulo}<h2 id="alta-de-ingrediente">{M.ingredientes.formTitulo}</h2>{/if}
	{#if borradorDeFormulario.recuperado}
		<AvisoDeBorrador onEmpezarDeCero={empezarDeCero} />
	{/if}
	<div class="campos">
		<div class="campo">
			<label for="nombre" id="nombre-etiqueta" aria-hidden="true">{M.comun.etiquetaNombre}</label>
			<input
				bind:this={referenciaNombre}
				id="nombre"
				type="text"
				bind:value={nombre}
				aria-labelledby="nombre-etiqueta"
				aria-invalid={errores.nombre ? 'true' : undefined}
				aria-describedby={errores.nombre ? 'nombre-error' : undefined}
			/>
			{#if errores.nombre}<p id="nombre-error" class="error">{errores.nombre}</p>{/if}
		</div>

		<div class="campo">
			<label for="familia" id="familia-etiqueta" aria-hidden="true"
				>{M.ingredientes.formEtiquetaUnidad}</label
			>
			<select id="familia" bind:value={familia} aria-labelledby="familia-etiqueta">
				<option value="peso">{M.ingredientes.opcionPeso}</option>
				<option value="volumen">{M.ingredientes.opcionVolumen}</option>
				<option value="conteo">{M.ingredientes.opcionConteo}</option>
			</select>
		</div>

		<CampoNumerico
			etiqueta={M.ingredientes.etiquetaCantidad(unidadBaseDe(familia))}
			identificador="cantidad"
			teclado="decimal"
			bind:valor={cantidad}
			mensajeError={errores.cantidad ?? ''}
		/>
		<CampoNumerico
			etiqueta={M.ingredientes.etiquetaPrecio}
			identificador="precio"
			teclado="decimal"
			bind:valor={precio}
			mensajeError={errores.precio ?? ''}
		/>
	</div>
	<button type="submit" class="boton-principal" disabled={guardando}
		><Mas tamano="1.25em" />{M.ingredientes.botonGuardar}</button
	>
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
		transition: border-color 150ms ease;
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}

	button:disabled {
		cursor: wait;
		opacity: 0.7;
	}

	.error {
		color: var(--color-error);
	}
</style>
