<script lang="ts">
	import { Capacitor } from '@capacitor/core';
	import { enlaceDeLlamada, enlaceDeWhatsApp, type CodigoPais } from '$lib/dominio/telefonos';
	import { M } from '$lib/mensajes/ui';

	let {
		telefono,
		pais,
		texto,
		etiquetaWhatsApp
	}: {
		telefono: string;
		pais: CodigoPais;
		texto?: string;
		etiquetaWhatsApp: string;
	} = $props();

	let llamada = $derived(enlaceDeLlamada(telefono, pais));
	let whatsapp = $derived(enlaceDeWhatsApp(telefono, pais, texto));
	let nativo = Capacitor.isNativePlatform();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -->
{#if llamada}
	<a class="boton-secundario" href={llamada}>{M.clientes.botonLlamar}</a>
{/if}
{#if whatsapp}
	<a
		class="boton-secundario"
		href={whatsapp}
		target={nativo ? undefined : '_blank'}
		rel={nativo ? undefined : 'noopener'}>{etiquetaWhatsApp}</a
	>
{/if}
<!-- eslint-enable svelte/no-navigation-without-resolve -->
