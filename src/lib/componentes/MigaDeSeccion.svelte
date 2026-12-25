<script lang="ts">
	import { untrack } from 'svelte';
	import { leerDatosDeMiga } from '$lib/datos/consultas/miga';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import type { SeccionMiga } from '$lib/dominio/miga';
	import {
		escenaDeAjustes,
		escenaDeCompras,
		escenaDeInicio,
		escenaDeIngredientes,
		escenaDeMercancias,
		escenaDePedidos,
		escenaDeRecetas,
		type EscenaMiga
	} from '$lib/miga/escena';
	import { migaSeMuestra } from '$lib/miga/presencia';
	import MigaViva from './MigaViva.svelte';

	let { seccion }: { seccion: SeccionMiga } = $props();

	const datos = untrack(() => enVivo(`miga-${seccion}`, () => leerDatosDeMiga(seccion)));
	const muestra = migaSeMuestra();

	let escena = $derived.by((): EscenaMiga | null => {
		const actual = datos.valor;
		if (!actual) return null;
		if (actual.seccion === 'inicio') return escenaDeInicio(actual.estado, actual.moneda);
		if (actual.seccion === 'pedidos') return escenaDePedidos(actual.situacion);
		if (actual.seccion === 'ingredientes') return escenaDeIngredientes(actual.situacion);
		if (actual.seccion === 'recetas') return escenaDeRecetas(actual.situacion);
		if (actual.seccion === 'mercancias') return escenaDeMercancias(actual.situacion, actual.moneda);
		if (actual.seccion === 'compras') return escenaDeCompras(actual.situacion);
		return escenaDeAjustes(actual.situacion);
	});
</script>

{#if muestra}
	{#if escena}
		<MigaViva {escena} />
	{/if}
{:else if escena !== null && escena.estado !== null}
	<p class="dato">{escena.estado}</p>
{/if}

<style>
	.dato {
		margin: 0;
		color: var(--color-text-secondary);
	}
</style>
