<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { DatosDePago } from '$lib/datos/consultas/pagos';
	import { interpretarMonto } from '$lib/dominio/entrada';
	import type { Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import CampoNumerico from './CampoNumerico.svelte';

	let {
		moneda,
		montoInicial = 0,
		fechaInicial = 0,
		identificador = 'pago',
		nombreAccesible,
		textoBoton,
		onGuardado,
		alFallar
	}: {
		moneda: Moneda;
		montoInicial?: number;
		fechaInicial?: number;
		identificador?: string;
		nombreAccesible: string;
		textoBoton: string;
		onGuardado: (datos: DatosDePago) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	let monto = $state(
		untrack(() => (montoInicial > 0 ? String(montoInicial / 10 ** moneda.decimales) : ''))
	);
	let fecha = $state(untrack(() => isoDe(fechaInicial)));
	let errores = $state<Record<string, string>>({});
	let guardando = $state(false);
	let ultimoInicial = untrack(() => montoInicial);

	$effect(() => {
		const inicial = montoInicial;
		if (guardando) {
			ultimoInicial = inicial;
			return;
		}
		if (inicial === ultimoInicial) return;
		ultimoInicial = inicial;
		monto = inicial > 0 ? String(inicial / 10 ** moneda.decimales) : '';
		errores = {};
	});

	function isoDe(marca: number): string {
		if (marca === 0) return '';
		const fechaLocal = new Date(marca);
		const anio = fechaLocal.getFullYear();
		const mes = String(fechaLocal.getMonth() + 1).padStart(2, '0');
		const dia = String(fechaLocal.getDate()).padStart(2, '0');
		return `${anio}-${mes}-${dia}`;
	}

	function marcaDe(iso: string): number {
		const [anio, mes, dia] = iso.split('-').map(Number);
		return new Date(anio, mes - 1, dia).getTime();
	}

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		if (guardando) return;
		const interpretado = monto.trim() === '' ? null : interpretarMonto(monto, moneda.decimales);
		const nuevos: Record<string, string> = {};
		if (interpretado === null || interpretado <= 0) nuevos.monto = M.pedidos.errorMonto;
		if (fecha === '') nuevos.fecha = M.pedidos.errorFechaPago;
		errores = nuevos;
		if (Object.keys(nuevos).length > 0) {
			alFallar?.();
			await tick();
			if (nuevos.monto) document.getElementById(`${identificador}-monto`)?.focus();
			else document.getElementById(`${identificador}-fecha`)?.focus();
			return;
		}
		guardando = true;
		try {
			await onGuardado({ montoCentavos: interpretado!, fecha: marcaDe(fecha) });
		} finally {
			guardando = false;
		}
		errores = {};
	}
</script>

<form novalidate onsubmit={guardar} aria-label={nombreAccesible}>
	<div class="campos">
		<CampoNumerico
			etiqueta={M.comun.etiquetaMonto}
			identificador={`${identificador}-monto`}
			teclado="decimal"
			bind:valor={monto}
			mensajeError={errores.monto ?? ''}
		/>
		<div class="campo">
			<label
				for={`${identificador}-fecha`}
				id={`${identificador}-fecha-etiqueta`}
				aria-hidden="true">{M.pedidos.etiquetaFechaPago}</label
			>
			<input
				id={`${identificador}-fecha`}
				type="date"
				bind:value={fecha}
				aria-labelledby={`${identificador}-fecha-etiqueta`}
				aria-invalid={errores.fecha ? 'true' : undefined}
				aria-describedby={errores.fecha ? `${identificador}-fecha-error` : undefined}
			/>
			{#if errores.fecha}
				<p id={`${identificador}-fecha-error`} class="error">{errores.fecha}</p>
			{/if}
		</div>
	</div>
	<button type="submit" class="boton-principal">{textoBoton}</button>
</form>

<style>
	form,
	.campos {
		display: grid;
		gap: 1rem;
	}

	.campo {
		display: grid;
		gap: 0.35rem;
	}

	label {
		font-weight: 600;
	}

	input {
		min-height: 44px;
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
		font: inherit;
	}

	.error {
		margin: 0;
		color: var(--color-error);
	}
</style>
