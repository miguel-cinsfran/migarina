<script lang="ts">
	import { tick } from 'svelte';
	import { interpretarMonto } from '$lib/dominio/entrada';
	import { formatear } from '$lib/dominio/dinero';
	import type { CadaDeGasto, Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';
	import GrupoDeOpciones from './GrupoDeOpciones.svelte';
	import ListaEditable from './ListaEditable.svelte';
	import Mas from './iconos/Mas.svelte';

	export interface GastoVisible {
		id: string;
		concepto: string;
		montoCentavos: number;
		cada?: CadaDeGasto;
	}

	let {
		gastos,
		moneda,
		onAgregar,
		onCambiar,
		onQuitar,
		alFallar
	}: {
		gastos: GastoVisible[];
		moneda: Moneda;
		onAgregar: (concepto: string, montoCentavos: number, cada: CadaDeGasto) => void | Promise<void>;
		onCambiar?: (
			gastoId: string,
			concepto: string,
			montoCentavos: number,
			cada: CadaDeGasto
		) => void | Promise<void>;
		onQuitar: (gastoId: string) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	let concepto = $state('');
	let monto = $state('');
	let cada = $state<CadaDeGasto>('tanda');
	let errores = $state<Record<string, string>>({});
	let referenciaConcepto: HTMLInputElement;

	let conceptoEdicion = $state('');
	let montoEdicion = $state('');
	let cadaEdicion = $state<CadaDeGasto>('tanda');
	let erroresEdicion = $state<Record<string, string>>({});
	let referenciaConceptoEdicion = $state<HTMLInputElement>();

	function partesDe(gasto: GastoVisible) {
		return {
			texto: gasto.concepto,
			importe: {
				valor: formatear(gasto.montoCentavos, moneda),
				nota: gasto.cada === 'pieza' ? M.renglones.porPieza : M.renglones.porTanda
			}
		};
	}

	async function agregar(evento: SubmitEvent) {
		evento.preventDefault();
		const nuevos: Record<string, string> = {};
		const montoCentavos = interpretarMonto(monto, moneda.decimales);
		if (!concepto.trim()) nuevos.concepto = M.comun.errorConceptoGasto;
		if (montoCentavos === null || montoCentavos === 0) nuevos.monto = M.recetas.errorMonto;
		errores = nuevos;
		if (Object.keys(nuevos).length > 0 || montoCentavos === null || montoCentavos === 0) {
			alFallar?.();
			await tick();
			if (errores.concepto) referenciaConcepto.focus();
			else document.getElementById('gasto-monto')?.focus();
			return;
		}

		await onAgregar(concepto.trim(), montoCentavos, cada);
		concepto = '';
		monto = '';
		cada = 'tanda';
		errores = {};
		await tick();
		referenciaConcepto.focus();
	}

	function abrir(gasto: GastoVisible) {
		conceptoEdicion = gasto.concepto;
		montoEdicion = String(gasto.montoCentavos / 10 ** moneda.decimales);
		cadaEdicion = gasto.cada ?? 'tanda';
		erroresEdicion = {};
		return `gasto-concepto-${gasto.id}`;
	}

	async function guardarCambio(evento: SubmitEvent, gasto: GastoVisible, cerrar: () => void) {
		evento.preventDefault();
		const nuevos: Record<string, string> = {};
		const montoCentavos = interpretarMonto(montoEdicion, moneda.decimales);
		if (!conceptoEdicion.trim()) nuevos.concepto = M.comun.errorConceptoGasto;
		if (montoCentavos === null || montoCentavos === 0) nuevos.monto = M.recetas.errorMonto;
		erroresEdicion = nuevos;
		if (Object.keys(nuevos).length > 0 || montoCentavos === null || montoCentavos === 0) {
			alFallar?.();
			await tick();
			if (erroresEdicion.concepto) referenciaConceptoEdicion?.focus();
			else document.getElementById(`gasto-monto-${gasto.id}`)?.focus();
			return;
		}

		await onCambiar?.(gasto.id, conceptoEdicion.trim(), montoCentavos, cadaEdicion);
		erroresEdicion = {};
		cerrar();
	}
</script>

<section aria-labelledby="gastos-de-la-tanda">
	<h2 id="gastos-de-la-tanda">{M.recetas.soloDeEstaRecetaTitulo}</h2>
	<p>{M.recetas.gastosDescripcion}</p>
	{#if gastos.length === 0}
		<p>{M.recetas.extrasVacios}</p>
	{:else}
		<ListaEditable
			elementos={gastos}
			textoDe={(gasto) =>
				M.recetas.gastoEnLista(gasto.concepto, formatear(gasto.montoCentavos, moneda), gasto.cada)}
			{partesDe}
			nombreQuitar={(gasto) => M.recetas.quitarExtraDe(gasto.concepto)}
			alAbrir={abrir}
			alQuitar={(gasto) => onQuitar(gasto.id)}
			alVacia={() => referenciaConcepto.focus()}
		>
			{#snippet formulario(gasto, cancelar, cerrar)}
				<form novalidate onsubmit={(evento) => guardarCambio(evento, gasto, cerrar)}>
					<div class="campo">
						<label
							for={`gasto-concepto-${gasto.id}`}
							id={`gasto-concepto-${gasto.id}-etiqueta`}
							aria-hidden="true">{M.comun.etiquetaConcepto}</label
						>
						<input
							bind:this={referenciaConceptoEdicion}
							id={`gasto-concepto-${gasto.id}`}
							type="text"
							bind:value={conceptoEdicion}
							aria-labelledby={`gasto-concepto-${gasto.id}-etiqueta`}
							aria-invalid={erroresEdicion.concepto ? 'true' : undefined}
							aria-describedby={erroresEdicion.concepto
								? `gasto-concepto-${gasto.id}-error`
								: undefined}
						/>
						{#if erroresEdicion.concepto}
							<p id={`gasto-concepto-${gasto.id}-error`} class="error">
								{erroresEdicion.concepto}
							</p>
						{/if}
					</div>
					<CampoNumerico
						etiqueta={M.comun.etiquetaMonto}
						identificador={`gasto-monto-${gasto.id}`}
						teclado="decimal"
						bind:valor={montoEdicion}
						mensajeError={erroresEdicion.monto ?? ''}
					/>
					<GrupoDeOpciones
						leyenda={M.recetas.gastoCadaLeyenda}
						nombre={`gasto-cada-${gasto.id}`}
						bind:valor={cadaEdicion}
						opciones={[
							{ valor: 'tanda', etiqueta: M.recetas.gastoCadaTanda },
							{ valor: 'pieza', etiqueta: M.recetas.gastoCadaPieza }
						]}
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
			<label for="gasto-concepto" id="gasto-concepto-etiqueta" aria-hidden="true"
				>{M.comun.etiquetaConcepto}</label
			>
			<input
				bind:this={referenciaConcepto}
				id="gasto-concepto"
				type="text"
				bind:value={concepto}
				aria-labelledby="gasto-concepto-etiqueta"
				aria-invalid={errores.concepto ? 'true' : undefined}
				aria-describedby={errores.concepto ? 'gasto-concepto-error' : undefined}
			/>
			{#if errores.concepto}<p id="gasto-concepto-error" class="error">{errores.concepto}</p>{/if}
		</div>
		<CampoNumerico
			etiqueta={M.comun.etiquetaMonto}
			identificador="gasto-monto"
			teclado="decimal"
			bind:valor={monto}
			mensajeError={errores.monto ?? ''}
		/>
		<GrupoDeOpciones
			leyenda={M.recetas.gastoCadaLeyenda}
			nombre="gasto-cada"
			bind:valor={cada}
			opciones={[
				{ valor: 'tanda', etiqueta: M.recetas.gastoCadaTanda },
				{ valor: 'pieza', etiqueta: M.recetas.gastoCadaPieza }
			]}
		/>
		<button type="submit" class="boton-principal"
			><Mas tamano="1.25em" />{M.recetas.botonAgregarExtra}</button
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
	h2,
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
