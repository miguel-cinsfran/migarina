<!--
  Ícono "cooking-pot" de Phosphor (https://phosphoricons.com), peso bold y fill.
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

<Icono {tamano} {clase} gesto="olla">
	{#snippet trazos()}
		{#if relleno}
			<path
				class="vapor"
				d="M88,48V16a8,8,0,0,1,16,0V48a8,8,0,0,1-16,0Zm40,8a8,8,0,0,0,8-8V16a8,8,0,0,0-16,0V48A8,8,0,0,0,128,56Zm32,0a8,8,0,0,0,8-8V16a8,8,0,0,0-16,0V48A8,8,0,0,0,160,56Z"
			/>
			<path
				d="M254.4,91.2a8,8,0,0,0-11.2-1.6L224,104V80a8,8,0,0,0-8-8H40a8,8,0,0,0-8,8v24L12.8,89.6a8,8,0,0,0-9.6,12.8L32,124v60a32,32,0,0,0,32,32H192a32,32,0,0,0,32-32V124l28.8-21.6A8,8,0,0,0,254.4,91.2Z"
			/>
		{:else}
			<path
				d="M253.76,93A12,12,0,0,0,237,90.24l-9,6.44V80a12,12,0,0,0-12-12H40A12,12,0,0,0,28,80V96.68l-9-6.44A12,12,0,1,0,5,109.76l23,16.42V184a36,36,0,0,0,36,36H192a36,36,0,0,0,36-36V126.18l23-16.42A12,12,0,0,0,253.76,93ZM204,184a12,12,0,0,1-12,12H64a12,12,0,0,1-12-12V92H204Z"
			/>
			<path
				class="vapor"
				d="M76,40V16a12,12,0,0,1,24,0V40a12,12,0,0,1-24,0Zm40,0V16a12,12,0,0,1,24,0V40a12,12,0,0,1-24,0Zm40,0V16a12,12,0,0,1,24,0V40a12,12,0,0,1-24,0Z"
			/>
		{/if}
	{/snippet}
</Icono>
