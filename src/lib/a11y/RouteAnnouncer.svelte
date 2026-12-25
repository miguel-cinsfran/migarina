<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { tick } from 'svelte';
	import { anunciarCambioDeRuta } from './anuncio-de-ruta';
	import { reaplicarFocoPendiente } from './foco';

	afterNavigate(async () => {
		await tick();
		document.getElementById('svelte-announcer')?.setAttribute('aria-hidden', 'true');
		reaplicarFocoPendiente();
		await anunciarCambioDeRuta();
	});
</script>
