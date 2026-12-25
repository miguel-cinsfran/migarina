<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { interpretarMonto, interpretarPorcentaje } from '$lib/dominio/entrada';
	import { MONEDAS, nombreDeMoneda, nombreEnPluralDeMoneda } from '$lib/dominio/monedas';
	import type { Ajustes } from '$lib/datos/consultas';
	import type { Moneda } from '$lib/dominio/tipos';
	import { sonido } from '$lib/sonido/sonido';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';

	let {
		ajustes,
		datosCargados,
		onCambiarMoneda,
		onGuardarAjustes
	}: {
		ajustes: Ajustes;
		datosCargados: boolean;
		onCambiarMoneda: (moneda: Moneda) => void | Promise<void>;
		onGuardarAjustes: (cambios: Partial<Omit<Ajustes, 'id'>>) => void | Promise<void>;
	} = $props();

	let monedaElegida = $state('');
	let recargo = $state('');
	let redondeo = $state('');
	let errores = $state<Record<string, string>>({});

	$effect(() => {
		if (!monedaElegida) monedaElegida = ajustes.moneda.codigo;
		if (!recargo) recargo = String(ajustes.recargoPorciento);
		if (!redondeo)
			// Con los decimales de la moneda: en pesos se escribe 0.50 y no 0.5,
			// que es como se lee y como se vuelve a escribir.
			redondeo = (ajustes.moneda.multiploRedondeoCentavos / 10 ** ajustes.moneda.decimales).toFixed(
				ajustes.moneda.decimales
			);
	});

	const monedas = Object.values(MONEDAS);

	// La moneda ELEGIDA en el desplegable, que todavia no se aplico. Solo la
	// usa el boton que la aplica: en cualquier otro lado seria una via para
	// cambiar la moneda sin pasar por la regla que lo impide.
	function monedaElegidaCompleta(): Moneda {
		return monedas.find((moneda) => moneda.codigo === monedaElegida) ?? ajustes.moneda;
	}

	async function cambiarMoneda() {
		if (datosCargados) {
			avisar(M.ajustes.errorMonedaBloqueada, 'error');
			sonido.reproducir('error');
			return;
		}
		await onCambiarMoneda(monedaElegidaCompleta());
		avisar(M.ajustes.monedaCambiada(nombreDeMoneda(monedaElegida)));
		sonido.reproducir('ajuste');
	}

	async function guardarCambios() {
		const valorRecargo = interpretarPorcentaje(recargo);
		const valorRedondeo = interpretarMonto(redondeo, ajustes.moneda.decimales);
		const nuevos: Record<string, string> = {};
		if (valorRecargo === null) nuevos.recargo = M.comun.errorRecargoValido;
		if (valorRedondeo === null || valorRedondeo <= 0) nuevos.redondeo = M.ajustes.errorRedondeo;
		errores = nuevos;
		const primero = ['recargo', 'redondeo'].find((id) => nuevos[id]);
		if (primero || valorRecargo === null || valorRedondeo === null) {
			sonido.reproducir('error');
			if (primero) document.getElementById(primero)?.focus();
			return;
		}
		const cambios: Partial<Omit<Ajustes, 'id'>> = {
			recargoPorciento: valorRecargo,
			moneda: { ...ajustes.moneda, multiploRedondeoCentavos: valorRedondeo }
		};
		await onGuardarAjustes(cambios);
		avisar(M.ajustes.cambiosGuardados);
		sonido.reproducir('ajuste');
	}
</script>

<section aria-label={M.ajustes.preferenciasTitulo}>
	<div class="campo">
		<label for="moneda" id="moneda-etiqueta" aria-hidden="true">{M.ajustes.etiquetaMoneda}</label>
		<select id="moneda" bind:value={monedaElegida} aria-labelledby="moneda-etiqueta">
			{#each monedas as moneda (moneda.codigo)}
				<option value={moneda.codigo}>{nombreDeMoneda(moneda.codigo)}</option>
			{/each}
		</select>
		<button type="button" class="boton-secundario" onclick={cambiarMoneda}
			>{M.ajustes.botonAplicarMoneda}</button
		>
	</div>

	<div class="ajuste">
		<CampoNumerico
			etiqueta={M.ajustes.etiquetaRecargo}
			identificador="recargo"
			teclado="decimal"
			bind:valor={recargo}
			mensajeError={errores.recargo ?? ''}
		/>
		<p>{M.ajustes.ejemploRecargo}</p>
	</div>

	<div class="ajuste">
		<CampoNumerico
			etiqueta={M.ajustes.etiquetaRedondeo(nombreEnPluralDeMoneda(ajustes.moneda.codigo))}
			identificador="redondeo"
			teclado="decimal"
			bind:valor={redondeo}
			mensajeError={errores.redondeo ?? ''}
		/>
		<p>
			{M.ajustes.ayudaRedondeo}
		</p>
	</div>

	<button type="button" class="boton-principal" onclick={guardarCambios}
		>{M.comun.botonGuardarCambios}</button
	>
</section>

<style>
	section {
		display: grid;
		gap: 1.25rem;
	}

	p {
		margin: 0;
	}

	.campo,
	.ajuste {
		display: grid;
		gap: 0.5rem;
	}

	label {
		font-weight: 600;
	}

	select {
		min-height: 44px;
		font: inherit;
	}

	select {
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		transition: border-color 150ms ease;
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}
</style>
