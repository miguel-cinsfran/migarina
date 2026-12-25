<!--
  Ícono "plus" de Phosphor (https://phosphoricons.com), peso bold.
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

<Icono {tamano} {clase} gesto="mas">
	{#snippet trazos()}
		<path
			d="M228,128a12,12,0,0,1-12,12H140v76a12,12,0,0,1-24,0V140H40a12,12,0,0,1,0-24h76V40a12,12,0,0,1,24,0v76h76A12,12,0,0,1,228,128Z"
		/>
	{/snippet}
</Icono>
