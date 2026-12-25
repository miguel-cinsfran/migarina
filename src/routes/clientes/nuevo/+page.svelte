<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeCliente from '$lib/componentes/FormularioDeCliente.svelte';
	import {
		crearCliente,
		obtenerAjustes,
		paisDeNegocio,
		type DatosDeCliente
	} from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { irAtras } from '$lib/navegacion/volver';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	let conPais = $derived(ajustes.valor?.negocio?.otrosPaises ?? false);
	let paisInicial = $derived(ajustes.valor ? paisDeNegocio(ajustes.valor) : 'MX');

	async function guardarCliente(datos: DatosDeCliente) {
		await crearCliente(undefined, datos);
		await irAtras('/clientes', M.clientes.titulo);
		avisar(M.comun.agregado(datos.nombre));
		sonido.reproducir('guardado');
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.clientes.agregarTitulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/clientes" seccion={M.clientes.titulo} />
	<h1 tabindex="-1">{M.clientes.agregarTitulo}</h1>
	{#if ajustes.valor}
		<FormularioDeCliente
			textoBoton={M.clientes.botonGuardar}
			onGuardado={guardarCliente}
			alFallar={() => sonido.reproducir('error')}
			identificador="cliente"
			{conPais}
			{paisInicial}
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
