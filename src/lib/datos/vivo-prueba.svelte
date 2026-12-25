<script lang="ts">
	import { untrack } from 'svelte';
	import { enVivo } from './vivo.svelte';

	let {
		clave,
		consulta
	}: {
		clave: string;
		consulta: () => unknown | Promise<unknown>;
	} = $props();

	const vivo = untrack(() => enVivo(clave, consulta));
</script>

<p data-testid="valor">{vivo.valor === undefined ? 'sin-valor' : JSON.stringify(vivo.valor)}</p>
<p data-testid="error">{vivo.error === null ? 'sin-error' : 'con-error'}</p>
