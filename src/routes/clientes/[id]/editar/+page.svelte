<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { page } from '$app/state';
	import { avisar } from '$lib/a11y/avisar.svelte';
	import { enfocarLlegada } from '$lib/a11y/foco';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import FormularioDeCliente from '$lib/componentes/FormularioDeCliente.svelte';
	import {
		actualizarCliente,
		listarClientes,
		obtenerAjustes,
		paisDeNegocio,
		type DatosDeCliente
	} from '$lib/datos/consultas';
	import type { Ajustes, Cliente } from '$lib/datos/db';
	import { irAtras } from '$lib/navegacion/volver';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	let cliente = $state<Cliente>();
	let ajustes = $state<Ajustes>();
	let noEncontrado = $state(false);
	let clienteId = $derived(page.params.id ?? '');
	let conPais = $derived(ajustes?.negocio?.otrosPaises ?? false);
	let paisInicial = $derived(ajustes ? paisDeNegocio(ajustes) : 'MX');

	async function buscar() {
		return (await listarClientes()).find((item) => item.id === clienteId);
	}

	async function cargar() {
		const [encontrado, ajustesActuales] = await Promise.all([buscar(), obtenerAjustes()]);
		ajustes = ajustesActuales;
		if (!encontrado) noEncontrado = true;
		else cliente = encontrado;
		await tick();
		enfocarLlegada();
	}

	async function guardar(datos: DatosDeCliente) {
		await actualizarCliente(undefined, clienteId, datos);
		cliente = await buscar();
		const aviso = M.clientes.guardado;
		await irAtras(`/clientes/${clienteId}`, datos.nombre);
		avisar(aviso);
		sonido.reproducir('guardado');
	}

	onMount(cargar);
</script>

<svelte:head
	><title
		>{cliente
			? M.clientes.tituloDatosDe(cliente.nombre)
			: noEncontrado
				? M.clientes.noEncontradoTitulo
				: M.clientes.detalleTituloDefecto}</title
	></svelte:head
>

<div class="pantalla">
	{#if noEncontrado}
		<BotonVolver destino="/clientes" seccion={M.clientes.titulo} />
		<h1 tabindex="-1">{M.clientes.noEncontradoTitulo}</h1>
		<p>{M.clientes.noEncontradoTexto}</p>
	{:else if cliente}
		<BotonVolver destino={`/clientes/${clienteId}`} seccion={cliente.nombre} />
		<h1 tabindex="-1">{M.clientes.tituloDatosDe(cliente.nombre)}</h1>
		<FormularioDeCliente
			textoBoton={M.comun.botonGuardarCambios}
			inicial={{ nombre: cliente.nombre, telefono: cliente.telefono, pais: cliente.pais }}
			onGuardado={guardar}
			alFallar={() => sonido.reproducir('error')}
			identificador="cliente-editar"
			{conPais}
			{paisInicial}
		/>
	{/if}
</div>

<style>
	h1,
	p {
		margin: 0;
	}
</style>
