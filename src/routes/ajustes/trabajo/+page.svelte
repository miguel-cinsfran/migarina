<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeTrabajo from '$lib/componentes/FormularioDeTrabajo.svelte';
	import { guardarAjustes, obtenerAjustes } from '$lib/datos/consultas';
	import { db } from '$lib/datos/db';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { costoDeHoraCc } from '$lib/dominio/costos';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import type { Trabajo } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const ajustesVivos = enVivo('ajustes', obtenerAjustes);

	async function guardar(trabajo?: Trabajo) {
		await guardarAjustes(db, { trabajo });
		const moneda = ajustesVivos.valor?.moneda;
		const hora = trabajo ? costoDeHoraCc(trabajo) : null;
		avisar(
			hora !== null && moneda
				? M.ajustes.cambiosGuardadosConHora(formatear(aCentavos(hora), moneda))
				: M.ajustes.cambiosGuardados
		);
		sonido.reproducir('ajuste');
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.ajustes.trabajoTitulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.ajustes.trabajoTitulo}</h1>
	<p>{M.ajustes.trabajoDescripcion}</p>
	{#if ajustesVivos.valor}
		<FormularioDeTrabajo
			trabajo={ajustesVivos.valor.trabajo}
			moneda={ajustesVivos.valor.moneda}
			onGuardado={guardar}
		/>
		{#if ajustesVivos.valor.trabajo}
			{@const hora = costoDeHoraCc(ajustesVivos.valor.trabajo)}
			{#if hora !== null}
				<p>
					{M.ajustes.horaCuesta(formatear(aCentavos(hora), ajustesVivos.valor.moneda))}
				</p>
			{/if}
		{/if}
	{:else}
		<p>{M.ajustes.cargando}</p>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
