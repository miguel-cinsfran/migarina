<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeMedidas from '$lib/componentes/FormularioDeMedidas.svelte';
	import { guardarMedidas, obtenerAjustes } from '$lib/datos/consultas';
	import { db } from '$lib/datos/db';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { MEDIDAS_DE_FABRICA } from '$lib/dominio/medidas';
	import type { Medidas } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const ajustesVivos = enVivo('ajustes', obtenerAjustes);

	async function guardar(medidas: Medidas) {
		const cambios = await guardarMedidas(db, medidas);
		avisar(M.medidas.avisoGuardado(cambios));
		sonido.reproducir('ajuste');
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.medidas.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.medidas.titulo}</h1>
	{#if ajustesVivos.valor}
		<FormularioDeMedidas
			medidas={ajustesVivos.valor.medidas ?? MEDIDAS_DE_FABRICA}
			onGuardado={guardar}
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
