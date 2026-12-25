<!--
  Ícono "arrow-left" de Phosphor (https://phosphoricons.com), peso bold.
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

<Icono {tamano} {clase} gesto="flecha-izquierda">
	{#snippet trazos()}
		<path
			d="M228,128a12,12,0,0,1-12,12H69l51.52,51.51a12,12,0,0,1-17,17l-72-72a12,12,0,0,1,0-17l72-72a12,12,0,0,1,17,17L69,116H216A12,12,0,0,1,228,128Z"
		/>
	{/snippet}
</Icono>
