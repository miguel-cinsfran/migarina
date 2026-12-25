<script lang="ts">
	import { tick } from 'svelte';
	import type { DatosDePrecio } from '$lib/datos/consultas';
	import { interpretarMonto, interpretarPorcentaje } from '$lib/dominio/entrada';
	import type { Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';
	import GrupoDeOpciones from './GrupoDeOpciones.svelte';

	let {
		moneda,
		recargoGeneral,
		recargoPorciento,
		precioFijoCentavos,
		precioDeHoy,
		onGuardado,
		alFallar
	}: {
		moneda: Moneda;
		recargoGeneral: number;
		recargoPorciento: number | null;
		precioFijoCentavos?: number;
		precioDeHoy: number | null;
		onGuardado: (datos: DatosDePrecio) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	let opcion = $state('recargo');
	let recargo = $state('');
	let precio = $state('');
	let arranqueAplicado = false;
	$effect.pre(() => {
		if (arranqueAplicado) return;
		arranqueAplicado = true;
		opcion = precioFijoCentavos !== undefined ? 'fijo' : 'recargo';
		recargo = recargoPorciento === null ? '' : String(recargoPorciento);
		const precioInicial = precioFijoCentavos ?? precioDeHoy;
		precio =
			precioInicial === null
				? ''
				: (precioInicial / 10 ** moneda.decimales).toFixed(moneda.decimales);
	});
	let errores = $state<Record<string, string>>({});
	let esFijo = $derived(opcion === 'fijo');

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const nuevos: Record<string, string> = {};
		const recargoPropio = recargo.trim() ? interpretarPorcentaje(recargo) : null;
		const precioCentavos = interpretarMonto(precio, moneda.decimales);
		if (esFijo && (precioCentavos === null || precioCentavos <= 0))
			nuevos.precio = M.comun.errorPrecioValido;
		if (!esFijo && recargo.trim() && recargoPropio === null)
			nuevos.recargo = M.comun.errorRecargoValido;
		errores = nuevos;

		if (Object.keys(nuevos).length > 0) {
			alFallar?.();
			await tick();
			document.getElementById(esFijo ? 'precio-fijo' : 'precio-recargo')?.focus();
			return;
		}
		await onGuardado({
			recargoPorciento: esFijo ? (recargoPropio ?? recargoPorciento) : recargoPropio,
			precioFijoCentavos: esFijo ? precioCentavos! : null
		});
	}
</script>

<form novalidate onsubmit={guardar}>
	<div class="campos">
		<GrupoDeOpciones
			leyenda={M.comun.comoSePoneElPrecio}
			nombre="precio-de-venta"
			opciones={[
				{ valor: 'recargo', etiqueta: M.comun.opcionConRecargo },
				{ valor: 'fijo', etiqueta: M.comun.opcionPrecioFijo }
			]}
			bind:valor={opcion}
		/>
		{#if esFijo}
			<CampoNumerico
				etiqueta={M.comun.etiquetaPrecioDeVenta}
				identificador="precio-fijo"
				teclado="decimal"
				bind:valor={precio}
				mensajeError={errores.precio ?? ''}
			/>
		{:else}
			<CampoNumerico
				etiqueta={M.comun.etiquetaRecargoOpcional}
				identificador="precio-recargo"
				teclado="decimal"
				ayuda={M.comun.ayudaRecargoGeneral(recargoGeneral)}
				bind:valor={recargo}
				mensajeError={errores.recargo ?? ''}
			/>
		{/if}
	</div>
	<button type="submit" class="boton-principal">{M.comun.botonGuardarCambios}</button>
</form>

<style>
	form,
	.campos {
		display: grid;
		gap: 1rem;
	}

	button {
		justify-self: start;
	}
</style>
