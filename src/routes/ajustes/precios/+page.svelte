<script lang="ts">
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeAjustes from '$lib/componentes/FormularioDeAjustes.svelte';
	import { db } from '$lib/datos/db';
	import {
		guardarAjustes,
		hayDatosCargados,
		obtenerAjustes,
		type Ajustes
	} from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { M } from '$lib/mensajes/ui';

	const ajustesVivos = enVivo('ajustes', obtenerAjustes);
	const datosCargadosVivos = enVivo('datos-cargados', hayDatosCargados);

	async function cambiarMoneda(moneda: NonNullable<Ajustes['moneda']>) {
		await guardarAjustes(db, { moneda });
	}

	async function guardarCambios(cambios: Partial<Omit<Ajustes, 'id'>>) {
		await guardarAjustes(db, cambios);
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.ajustes.preciosTitulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.ajustes.preciosTitulo}</h1>
	{#if ajustesVivos.valor}
		<FormularioDeAjustes
			ajustes={ajustesVivos.valor}
			datosCargados={datosCargadosVivos.valor ?? false}
			onCambiarMoneda={cambiarMoneda}
			onGuardarAjustes={guardarCambios}
		/>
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
