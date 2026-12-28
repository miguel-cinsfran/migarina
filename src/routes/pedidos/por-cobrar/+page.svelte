<script lang="ts">
	import PantallaDePedidos from '$lib/componentes/PantallaDePedidos.svelte';
	import RenglonDeImporte from '$lib/componentes/RenglonDeImporte.svelte';
	import { listarPedidos, obtenerAjustes } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { formatear } from '$lib/dominio/dinero';
	import { pedidosPorCobrar } from '$lib/dominio/pedidos';
	import { M } from '$lib/mensajes/ui';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	const pedidosVivos = enVivo('pedidos', listarPedidos);

	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let porCobrar = $derived(pedidosVivos.valor ? pedidosPorCobrar(pedidosVivos.valor) : undefined);
	let totalCentavos = $derived(
		(porCobrar ?? []).reduce((suma, pedido) => suma + pedido.saldoCentavos, 0)
	);
</script>

<PantallaDePedidos
	titulo={M.pedidos.porCobrarTitulo}
	pedidos={porCobrar}
	vacio={M.pedidos.sinPorCobrar}
>
	{#snippet fragmento()}
		{#if porCobrar && porCobrar.length > 0 && moneda}
			{@const total = formatear(totalCentavos, moneda)}
			<RenglonDeImporte
				etiqueta={M.filasDePedidos.enTotal}
				importe={total}
				texto={M.pedidos.totalPorCobrar(total)}
				destacado
				tono="neutro"
			/>
		{/if}
	{/snippet}
</PantallaDePedidos>
