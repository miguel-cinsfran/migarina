<script lang="ts">
	import type { MercanciaDePedido } from '$lib/datos/consultas/mercado';
	import { aCentavos, formatear } from '$lib/dominio/dinero';
	import type { ItemDeMercado, NecesidadesDeCompra } from '$lib/dominio/mercado';
	import { estaMarcado } from '$lib/dominio/por-comprar';
	import { textoDeCantidadDeFamilia } from '$lib/dominio/recetario';
	import type { Moneda } from '$lib/dominio/tipos';
	import { claveDe } from '$lib/mercado/lista-guardada';
	import { M } from '$lib/mensajes/ui';
	import EstadoVacio from './EstadoVacio.svelte';
	import RenglonDeImporte from './RenglonDeImporte.svelte';
	import RenglonesDeFila from './RenglonesDeFila.svelte';

	let {
		resultado,
		moneda,
		mercancias = [],
		marcados = {},
		alMarcar,
		alcanzan = []
	}: {
		resultado: NecesidadesDeCompra;
		moneda: Moneda;
		mercancias?: MercanciaDePedido[];
		marcados?: Record<string, number>;
		alMarcar?: (clave: string, marcado: boolean, cantidad: number) => void;
		alcanzan?: string[];
	} = $props();

	let filas = $derived([
		...resultado.items.map((item) => ({
			clave: claveDe('ingrediente', item.ingredienteId),
			cantidad: item.cantidad
		})),
		...mercancias.map((mercancia) => ({
			clave: claveDe('mercancia', mercancia.refId),
			cantidad: mercancia.cantidad
		}))
	]);
	let porMarcar = $derived(
		filas.filter((fila) => !estaMarcado(fila.cantidad, marcados[fila.clave])).length
	);

	function fila(item: ItemDeMercado): string {
		return M.mercado.lineaDeCompra(
			item.nombre,
			textoDeCantidadDeFamilia(item.cantidad, item.familia),
			formatear(aCentavos(item.costoCc), moneda)
		);
	}

	function total(): string {
		return formatear(aCentavos(resultado.totalCc), moneda);
	}
</script>

<section aria-label={M.mercado.queComprar}>
	<h2 id="que-comprar" tabindex="-1">{M.mercado.queComprar}</h2>
	{#if filas.length === 0 && alcanzan.length === 0 && resultado.faltantes.length === 0}
		<EstadoVacio texto={M.mercado.listaVacia} />
	{:else}
		{#if filas.length > 0}
			<p>
				{porMarcar === 0 ? M.mercado.yaEstaTodo : M.mercado.progreso(porMarcar, filas.length)}
			</p>
		{/if}
		{#if resultado.items.length > 0}
			<ul class="bloque">
				{#each resultado.items as item (item.ingredienteId)}
					{@const clave = claveDe('ingrediente', item.ingredienteId)}
					{@const cantidad = textoDeCantidadDeFamilia(item.cantidad, item.familia)}
					{@const costo = formatear(aCentavos(item.costoCc), moneda)}
					<li class="fila-de-casilla">
						<input
							id={`comprar-${clave}`}
							type="checkbox"
							checked={estaMarcado(item.cantidad, marcados[clave])}
							onchange={(evento) => alMarcar?.(clave, evento.currentTarget.checked, item.cantidad)}
						/>
						<label for={`comprar-${clave}`}>
							<span class="texto-encima">{fila(item)}</span>
							<span class="visible" aria-hidden="true">
								<RenglonesDeFila
									texto={item.nombre}
									detalle={cantidad}
									importe={{ valor: costo, nota: M.renglones.aprox }}
								/>
							</span>
						</label>
					</li>
				{/each}
			</ul>
			<RenglonDeImporte
				etiqueta={M.renglones.totalEstimado}
				importe={total()}
				texto={M.mercado.totalEstimado(total())}
				destacado
				tono="neutro"
			/>
		{/if}
		{#if alcanzan.length > 0}
			<p>{M.mercado.alcanzaConLoQueHay(alcanzan)}</p>
		{/if}
		{#if resultado.faltantes.length > 0}
			<p>{M.mercado.avisoFaltantes}</p>
		{/if}
		{#if mercancias.length > 0}
			<ul class="bloque">
				{#each mercancias as mercancia (mercancia.refId)}
					{@const clave = claveDe('mercancia', mercancia.refId)}
					<li class="fila-de-casilla">
						<input
							id={`comprar-${clave}`}
							type="checkbox"
							checked={estaMarcado(mercancia.cantidad, marcados[clave])}
							onchange={(evento) =>
								alMarcar?.(clave, evento.currentTarget.checked, mercancia.cantidad)}
						/>
						<label for={`comprar-${clave}`}>
							{M.mercado.lineaDeMercancia(mercancia.cantidad, mercancia.nombre)}
						</label>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</section>

<style>
	section {
		display: grid;
		gap: 0.75rem;
	}

	h2,
	p,
	ul {
		margin: 0;
	}

	ul {
		display: grid;
		gap: 0.35rem;
	}

	label {
		position: relative;
		flex: 1;
		min-width: 0;
	}

	.visible {
		display: flex;
		flex: 1;
		min-width: 0;
	}

	input:checked + label {
		text-decoration: line-through;
	}

	input:checked + label :global(.principal),
	input:checked + label :global(.detalle),
	input:checked + label :global(.importe),
	input:checked + label :global(.nota) {
		text-decoration: line-through;
	}
</style>
