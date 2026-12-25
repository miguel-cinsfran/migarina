<!--
  Ícono "x" de Phosphor (https://phosphoricons.com), peso bold.
  Licencia MIT: Copyright (c) 2023 Phosphor Icons. Copiado en línea, sin
  dependencia, para que funcione sin conexión.
-->
<script lang="ts">
	import Icono from './Icono.svelte';

	let {
		tamano = '1.5em',
		clase = ''
	}: {
		tamano?: string;
		clase?: string;
	} = $props();
</script>

<Icono {tamano} {clase} gesto="equis">
	{#snippet trazos()}
		<path
			d="M208.49,191.51a12,12,0,0,1-17,17L128,145,64.49,208.49a12,12,0,0,1-17-17L111,128,47.51,64.49a12,12,0,0,1,17-17L128,111l63.51-63.52a12,12,0,0,1,17,17L145,128Z"
		/>
	{/snippet}
</Icono>
