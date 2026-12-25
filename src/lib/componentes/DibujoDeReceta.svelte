<script lang="ts">
	import type { Component } from 'svelte';
	import type { Dibujo } from '$lib/dominio/dibujos';
	import Bebida from './iconos/Bebida.svelte';
	import Camaron from './iconos/Camaron.svelte';
	import Chile from './iconos/Chile.svelte';
	import Galleta from './iconos/Galleta.svelte';
	import Hamburguesa from './iconos/Hamburguesa.svelte';
	import Helado from './iconos/Helado.svelte';
	import Olla from './iconos/Olla.svelte';
	import Pan from './iconos/Pan.svelte';
	import Pastel from './iconos/Pastel.svelte';
	import Pescado from './iconos/Pescado.svelte';
	import Pizza from './iconos/Pizza.svelte';
	import Plato from './iconos/Plato.svelte';
	import Queso from './iconos/Queso.svelte';
	import Sopa from './iconos/Sopa.svelte';
	import Zanahoria from './iconos/Zanahoria.svelte';

	let {
		dibujo,
		tamano = '1.75em',
		clase = ''
	}: {
		dibujo: Dibujo;
		tamano?: string;
		clase?: string;
	} = $props();

	const ICONOS: Record<Dibujo, Component<{ tamano?: string; clase?: string }>> = {
		galleta: Galleta,
		pastel: Pastel,
		pan: Pan,
		chile: Chile,
		plato: Plato,
		sopa: Sopa,
		hamburguesa: Hamburguesa,
		pizza: Pizza,
		pescado: Pescado,
		camaron: Camaron,
		helado: Helado,
		bebida: Bebida,
		zanahoria: Zanahoria,
		queso: Queso,
		olla: Olla
	};

	let IconoDelDibujo = $derived(ICONOS[dibujo]);
</script>

<IconoDelDibujo {tamano} {clase} />
