<script lang="ts">
	import PantallaDePedidos from '$lib/componentes/PantallaDePedidos.svelte';
	import { listarPedidos } from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { M } from '$lib/mensajes/ui';

	const pedidosVivos = enVivo('pedidos', listarPedidos);
	let pendientes = $derived(pedidosVivos.valor?.filter((pedido) => pedido.estado === 'pendiente'));
</script>

<PantallaDePedidos
	titulo={M.pedidos.pendientesTitulo}
	pedidos={pendientes}
	vacio={M.pedidos.sinPendientes}
/>
