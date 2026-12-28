<script lang="ts">
	import { Capacitor } from '@capacitor/core';
	import { enlaceDeLlamada, enlaceDeWhatsApp, type CodigoPais } from '$lib/dominio/telefonos';
	import { M } from '$lib/mensajes/ui';
	import FilaDeAccion from './FilaDeAccion.svelte';
	import Telefono from './iconos/Telefono.svelte';
	import WhatsApp from './iconos/WhatsApp.svelte';

	let {
		telefono,
		pais,
		texto,
		etiquetaWhatsApp,
		enBloque = true
	}: {
		telefono: string;
		pais: CodigoPais;
		texto?: string;
		etiquetaWhatsApp: string;
		enBloque?: boolean;
	} = $props();

	let llamada = $derived(enlaceDeLlamada(telefono, pais));
	let whatsapp = $derived(enlaceDeWhatsApp(telefono, pais, texto));
	let nativo = Capacitor.isNativePlatform();
</script>

{#snippet filas()}
	{#if llamada}
		<FilaDeAccion texto={M.clientes.botonLlamar} icono={Telefono} href={llamada} />
	{/if}
	{#if whatsapp}
		<FilaDeAccion
			texto={etiquetaWhatsApp}
			icono={WhatsApp}
			href={whatsapp}
			target={nativo ? undefined : '_blank'}
			rel={nativo ? undefined : 'noopener'}
		/>
	{/if}
{/snippet}

{#if llamada || whatsapp}
	{#if enBloque}
		<div class="bloque">{@render filas()}</div>
	{:else}
		{@render filas()}
	{/if}
{/if}
