<script lang="ts">
	export type PartesDeRenglones = {
		texto: string;
		detalle?: string;
		importe?: { valor: string; nota?: string };
	};

	let {
		texto,
		detalle,
		precio,
		importe,
		marca
	}: PartesDeRenglones & {
		precio?: string;
		marca?: { texto: string; tono: 'error' | 'aviso' };
	} = $props();
</script>

<span class="textos">
	<span class="renglon">
		<span class="principal"
			>{texto}{#if marca}<span class="marca {marca.tono}">{marca.texto}</span>{/if}</span
		>
		{#if precio}
			<span class="precio cifra">{precio}</span>
		{:else if importe}
			<span class="importe cifra">{importe.valor}</span>
		{/if}
	</span>
	{#if detalle || importe?.nota}
		<span class="renglon">
			{#if detalle}
				<span class="detalle">{detalle}</span>
			{/if}
			{#if importe?.nota}
				<span class="nota">{importe.nota}</span>
			{/if}
		</span>
	{/if}
</span>

<style>
	.textos {
		display: grid;
		flex: 1;
		gap: 0.15rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.renglon {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.75rem;
	}

	.principal,
	.detalle {
		flex: 1 1 9rem;
		min-width: 0;
	}

	.principal {
		font-weight: 600;
	}

	.precio,
	.importe,
	.nota {
		margin-left: auto;
		text-align: right;
		flex: 0 0 auto;
	}

	.precio {
		color: var(--color-accent-warm);
		font-size: 1.2em;
		font-weight: 700;
	}

	.importe {
		color: var(--color-text-primary);
		font-size: 1.1em;
		font-weight: 700;
	}

	.nota {
		color: var(--color-text-secondary);
		font-size: 0.9rem;
	}

	.detalle {
		color: var(--color-text-secondary);
	}

	.marca {
		display: inline-block;
		margin-left: 0.45rem;
		padding: 0.1rem 0.4rem;
		border: 1px solid currentColor;
		border-radius: var(--radio-control);
		background: transparent;
		font-size: 0.875rem;
		font-weight: 700;
		line-height: 1.35;
		white-space: nowrap;
	}

	.marca.error {
		color: var(--color-error);
	}

	.marca.aviso {
		color: var(--color-aviso);
	}
</style>
