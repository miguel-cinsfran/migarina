<!--
  Ícono "house" de Phosphor (https://phosphoricons.com), peso bold y fill.
  Licencia MIT: Copyright (c) 2023 Phosphor Icons. Copiado en línea, sin
  dependencia, para que funcione sin conexión.
-->
<script lang="ts">
	import Icono from './Icono.svelte';

	let {
		tamano = '1.5em',
		clase = '',
		relleno = false
	}: {
		tamano?: string;
		clase?: string;
		relleno?: boolean;
	} = $props();
</script>

<Icono {tamano} {clase} gesto="casa">
	{#snippet trazos()}
		{#if relleno}
			<path
				d="M224,120v96a8,8,0,0,1-8,8H160a8,8,0,0,1-8-8V164a4,4,0,0,0-4-4H108a4,4,0,0,0-4,4v52a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V120a16,16,0,0,1,4.69-11.31l80-80a16,16,0,0,1,22.62,0l80,80A16,16,0,0,1,224,120Z"
			/>
		{:else}
			<path
				d="M222.14,105.85l-80-80a20,20,0,0,0-28.28,0l-80,80A19.86,19.86,0,0,0,28,120v96a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V164h24v52a12,12,0,0,0,12,12h64a12,12,0,0,0,12-12V120A19.86,19.86,0,0,0,222.14,105.85ZM204,204H164V152a12,12,0,0,0-12-12H104a12,12,0,0,0-12,12v52H52V121.65l76-76,76,76Z"
			/>
		{/if}
	{/snippet}
</Icono>
