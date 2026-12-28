<script lang="ts">
	import { tick } from 'svelte';
	import { guardarConNombre } from '$lib/interfaz/guardar-con-nombre';
	import { formatear } from '$lib/dominio/dinero';
	import { interpretarEntero, interpretarMonto } from '$lib/dominio/entrada';
	import { gananciaDePresentacionCc } from '$lib/dominio/presentaciones';
	import type { Moneda, Presentacion } from '$lib/dominio/tipos';
	import { textoDeGananciaCorta } from '$lib/mensajes/comun';
	import { M, textoDeGanancia } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';
	import ListaEditable from './ListaEditable.svelte';
	import Mas from './iconos/Mas.svelte';

	let {
		presentaciones,
		moneda,
		porPiezaCc,
		onAgregar,
		onCambiar,
		onQuitar,
		alFallar
	}: {
		presentaciones: Presentacion[];
		moneda: Moneda;
		porPiezaCc: number | null;
		onAgregar: (nombre: string, piezas: number, precioCentavos: number) => void | Promise<void>;
		onCambiar?: (
			id: string,
			nombre: string,
			piezas: number,
			precioCentavos: number
		) => void | Promise<void>;
		onQuitar: (id: string) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	let nombre = $state('');
	let piezas = $state('');
	let precio = $state('');
	let errores = $state<Record<string, string>>({});
	let referenciaNombre = $state<HTMLInputElement>();

	let nombreEdicion = $state('');
	let piezasEdicion = $state('');
	let precioEdicion = $state('');
	let erroresEdicion = $state<Record<string, string>>({});
	let referenciaNombreEdicion = $state<HTMLInputElement>();

	function textoDe(item: Presentacion) {
		return M.presentaciones.renglon(
			item.nombre,
			item.piezas,
			formatear(item.precioCentavos, moneda),
			porPiezaCc === null
				? ''
				: textoDeGanancia(
						item.precioCentavos,
						gananciaDePresentacionCc(item.precioCentavos, porPiezaCc, item.piezas),
						moneda
					)
		);
	}

	function partesDe(item: Presentacion) {
		const ganancia =
			porPiezaCc === null
				? ''
				: textoDeGananciaCorta(
						gananciaDePresentacionCc(item.precioCentavos, porPiezaCc, item.piezas),
						moneda
					);
		const piezas = M.renglones.piezas(item.piezas);
		return {
			texto: item.nombre,
			detalle: ganancia ? `${piezas} ${ganancia}` : piezas,
			importe: { valor: formatear(item.precioCentavos, moneda) }
		};
	}

	async function agregar(evento: SubmitEvent) {
		evento.preventDefault();
		const nuevos: Record<string, string> = {};
		const piezasNumero = interpretarEntero(piezas);
		const precioCentavos = interpretarMonto(precio.trim(), moneda.decimales);
		if (!nombre.trim()) nuevos.nombre = M.presentaciones.errorNombre;
		if (piezasNumero === null) nuevos.piezas = M.presentaciones.errorPiezas;
		if (precioCentavos === null || precioCentavos === 0)
			nuevos.precio = M.presentaciones.errorPrecio;
		errores = nuevos;
		if (
			Object.keys(nuevos).length > 0 ||
			piezasNumero === null ||
			precioCentavos === null ||
			precioCentavos === 0
		) {
			alFallar?.();
			await tick();
			if (errores.nombre) referenciaNombre?.focus();
			else if (errores.piezas) document.getElementById('presentacion-piezas')?.focus();
			else document.getElementById('presentacion-precio')?.focus();
			return;
		}

		if (await guardarConNombre(() => onAgregar(nombre.trim(), piezasNumero, precioCentavos))) {
			errores = { nombre: M.presentaciones.errorNombreRepetido };
			alFallar?.();
			await tick();
			referenciaNombre?.focus();
			return;
		}
		nombre = '';
		piezas = '';
		precio = '';
		errores = {};
		await tick();
		referenciaNombre?.focus();
	}

	function abrir(item: Presentacion) {
		nombreEdicion = item.nombre;
		piezasEdicion = String(item.piezas);
		precioEdicion = String(item.precioCentavos / 10 ** moneda.decimales);
		erroresEdicion = {};
		return `presentacion-nombre-${item.id}`;
	}

	async function guardarCambio(evento: SubmitEvent, item: Presentacion, cerrar: () => void) {
		evento.preventDefault();
		const nuevos: Record<string, string> = {};
		const piezasNumero = interpretarEntero(piezasEdicion);
		const precioCentavos = interpretarMonto(precioEdicion.trim(), moneda.decimales);
		if (!nombreEdicion.trim()) nuevos.nombre = M.presentaciones.errorNombre;
		if (piezasNumero === null) nuevos.piezas = M.presentaciones.errorPiezas;
		if (precioCentavos === null || precioCentavos === 0)
			nuevos.precio = M.presentaciones.errorPrecio;
		erroresEdicion = nuevos;
		if (
			Object.keys(nuevos).length > 0 ||
			piezasNumero === null ||
			precioCentavos === null ||
			precioCentavos === 0
		) {
			alFallar?.();
			await tick();
			if (erroresEdicion.nombre) referenciaNombreEdicion?.focus();
			else if (erroresEdicion.piezas)
				document.getElementById(`presentacion-piezas-${item.id}`)?.focus();
			else document.getElementById(`presentacion-precio-${item.id}`)?.focus();
			return;
		}

		if (
			await guardarConNombre(() =>
				onCambiar?.(item.id, nombreEdicion.trim(), piezasNumero, precioCentavos)
			)
		) {
			erroresEdicion = { nombre: M.presentaciones.errorNombreRepetido };
			alFallar?.();
			await tick();
			referenciaNombreEdicion?.focus();
			return;
		}
		erroresEdicion = {};
		cerrar();
	}
</script>

<section>
	{#if presentaciones.length === 0}
		<p>{M.presentaciones.vacia}</p>
	{:else}
		<ListaEditable
			elementos={presentaciones}
			{textoDe}
			{partesDe}
			nombreQuitar={(item) => M.presentaciones.quitarDe(item.nombre)}
			pregunta={(item) => M.presentaciones.preguntaQuitar(item.nombre)}
			alAbrir={abrir}
			alQuitar={(item) => onQuitar(item.id)}
			alVacia={() => referenciaNombre?.focus()}
		>
			{#snippet formulario(item, cancelar, cerrar)}
				<form novalidate onsubmit={(evento) => guardarCambio(evento, item, cerrar)}>
					<div class="campo">
						<label
							for={`presentacion-nombre-${item.id}`}
							id={`presentacion-nombre-${item.id}-etiqueta`}
							aria-hidden="true">{M.comun.etiquetaNombre}</label
						>
						<input
							bind:this={referenciaNombreEdicion}
							id={`presentacion-nombre-${item.id}`}
							type="text"
							bind:value={nombreEdicion}
							aria-labelledby={`presentacion-nombre-${item.id}-etiqueta`}
							aria-invalid={erroresEdicion.nombre ? 'true' : undefined}
							aria-describedby={erroresEdicion.nombre
								? `presentacion-nombre-${item.id}-error`
								: undefined}
						/>
						{#if erroresEdicion.nombre}
							<p id={`presentacion-nombre-${item.id}-error`} class="error">
								{erroresEdicion.nombre}
							</p>
						{/if}
					</div>
					<CampoNumerico
						etiqueta={M.presentaciones.etiquetaPiezas}
						identificador={`presentacion-piezas-${item.id}`}
						teclado="entero"
						bind:valor={piezasEdicion}
						mensajeError={erroresEdicion.piezas ?? ''}
					/>
					<CampoNumerico
						etiqueta={M.presentaciones.etiquetaPrecio}
						identificador={`presentacion-precio-${item.id}`}
						teclado="decimal"
						bind:valor={precioEdicion}
						mensajeError={erroresEdicion.precio ?? ''}
					/>
					<div class="fila-de-botones">
						<button type="button" class="boton-secundario" onclick={cancelar}
							>{M.comun.botonCancelar}</button
						>
						<button type="submit" class="boton-principal">{M.comun.botonGuardarCambios}</button>
					</div>
				</form>
			{/snippet}
		</ListaEditable>
	{/if}
	<form novalidate onsubmit={agregar}>
		<div class="campo">
			<label for="presentacion-nombre" id="presentacion-nombre-etiqueta" aria-hidden="true"
				>{M.comun.etiquetaNombre}</label
			>
			<input
				bind:this={referenciaNombre}
				id="presentacion-nombre"
				type="text"
				bind:value={nombre}
				aria-labelledby="presentacion-nombre-etiqueta"
				aria-invalid={errores.nombre ? 'true' : undefined}
				aria-describedby={errores.nombre ? 'presentacion-nombre-error' : undefined}
			/>
			{#if errores.nombre}<p id="presentacion-nombre-error" class="error">{errores.nombre}</p>{/if}
		</div>
		<CampoNumerico
			etiqueta={M.presentaciones.etiquetaPiezas}
			identificador="presentacion-piezas"
			teclado="entero"
			bind:valor={piezas}
			mensajeError={errores.piezas ?? ''}
		/>
		<CampoNumerico
			etiqueta={M.presentaciones.etiquetaPrecio}
			identificador="presentacion-precio"
			teclado="decimal"
			bind:valor={precio}
			mensajeError={errores.precio ?? ''}
		/>
		<button type="submit" class="boton-principal"
			><Mas tamano="1.25em" />{M.presentaciones.botonAgregar}</button
		>
	</form>
</section>

<style>
	section,
	form,
	.campo {
		display: grid;
	}
	section {
		gap: 0.75rem;
	}
	form {
		gap: 1rem;
	}
	.campo {
		gap: 0.35rem;
	}
	p {
		margin: 0;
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
	.error {
		color: var(--color-error);
	}
</style>
