<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeNegocio from '$lib/componentes/FormularioDeNegocio.svelte';
	import { guardarAjustes, obtenerAjustes } from '$lib/datos/consultas';
	import { db, type Ajustes } from '$lib/datos/db';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	type Negocio = NonNullable<Ajustes['negocio']>;
	const ajustesVivos = enVivo('ajustes', obtenerAjustes);

	async function guardar(cambios: Partial<Negocio>, conAviso = true) {
		const actual = ajustesVivos.valor?.negocio;
		await guardarAjustes(db, {
			negocio: {
				nombre: actual?.nombre ?? '',
				comoPagar: actual?.comoPagar ?? '',
				pais: actual?.pais ?? null,
				otrosPaises: actual?.otrosPaises ?? false,
				...cambios
			}
		});
		if (conAviso) avisar(M.ajustes.cambiosGuardados);
		sonido.reproducir('ajuste');
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.ajustes.negocioTitulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/ajustes" seccion={M.barra.nombres.ajustes} />
	<h1 tabindex="-1">{M.ajustes.negocioTitulo}</h1>
	<p>{M.ajustes.negocioDescripcion}</p>
	{#if ajustesVivos.valor}
		<FormularioDeNegocio
			negocio={ajustesVivos.valor.negocio}
			moneda={ajustesVivos.valor.moneda}
			onGuardado={(datos) => guardar(datos)}
			onOtrosPaises={(otrosPaises) => guardar({ otrosPaises }, false)}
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
