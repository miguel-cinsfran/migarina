<!--
  Ícono "egg" de Phosphor (https://phosphoricons.com), peso bold.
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

<Icono {tamano} {clase} gesto="huevo">
	{#snippet trazos()}
		<path
			d="M190,57.34C171.06,29,147.88,12,128,12S84.94,29,66,57.34C46.94,86,36,120.46,36,152a92,92,0,0,0,184,0C220,120.46,209.06,86,190,57.34ZM128,220a68.07,68.07,0,0,1-68-68c0-61.12,46.19-116,68-116s68,54.88,68,116A68.07,68.07,0,0,1,128,220Z"
		/>
	{/snippet}
</Icono>
