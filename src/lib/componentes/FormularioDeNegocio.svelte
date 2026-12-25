<script lang="ts">
	import type { Ajustes } from '$lib/datos/db';
	import { PAISES, paisDeMoneda, type CodigoPais } from '$lib/dominio/telefonos';
	import type { Moneda } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import FilaInterruptor from './FilaInterruptor.svelte';

	let {
		negocio,
		moneda,
		onGuardado,
		onOtrosPaises
	}: {
		negocio?: Ajustes['negocio'];
		moneda: Moneda;
		onGuardado: (datos: {
			nombre: string;
			comoPagar: string;
			pais: CodigoPais | null;
		}) => void | Promise<void>;
		onOtrosPaises: (valor: boolean) => void | Promise<void>;
	} = $props();

	let nombre = $state('');
	let comoPagar = $state('');
	let pais = $state<CodigoPais>('MX');
	let otrosPaises = $state(false);
	let arranqueAplicado = false;
	$effect.pre(() => {
		if (!arranqueAplicado && moneda) {
			arranqueAplicado = true;
			nombre = negocio?.nombre ?? '';
			comoPagar = negocio?.comoPagar ?? '';
			pais = negocio?.pais ?? paisDeMoneda(moneda.codigo);
			otrosPaises = negocio?.otrosPaises ?? false;
		}
	});
	const paises = Object.values(PAISES);

	function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const paisDeLaMoneda = paisDeMoneda(moneda.codigo);
		void onGuardado({
			nombre: nombre.trim(),
			comoPagar: comoPagar.trim(),
			pais: pais === paisDeLaMoneda ? null : pais
		});
	}
</script>

<form novalidate onsubmit={guardar}>
	<div class="campo">
		<label for="negocio-nombre" id="negocio-nombre-etiqueta" aria-hidden="true"
			>{M.ajustes.etiquetaNombreNegocio}</label
		>
		<input
			id="negocio-nombre"
			type="text"
			bind:value={nombre}
			aria-labelledby="negocio-nombre-etiqueta"
		/>
	</div>
	<div class="campo">
		<label for="negocio-como-pagar" id="negocio-como-pagar-etiqueta" aria-hidden="true"
			>{M.ajustes.etiquetaComoPagar}</label
		>
		<textarea
			id="negocio-como-pagar"
			rows="3"
			bind:value={comoPagar}
			aria-labelledby="negocio-como-pagar-etiqueta"
			aria-describedby="negocio-como-pagar-ayuda"></textarea>
		<p id="negocio-como-pagar-ayuda" class="ayuda" aria-hidden="true">
			{M.ajustes.ayudaComoPagar}
		</p>
	</div>
	<div class="campo">
		<label for="negocio-pais" id="negocio-pais-etiqueta" aria-hidden="true"
			>{M.ajustes.etiquetaPaisClientes}</label
		>
		<select id="negocio-pais" bind:value={pais} aria-labelledby="negocio-pais-etiqueta">
			{#each paises as opcion (opcion.codigo)}
				<option value={opcion.codigo}>{opcion.nombre}</option>
			{/each}
		</select>
	</div>
	<div class="bloque">
		<FilaInterruptor
			nombre={M.ajustes.interruptorOtrosPaises}
			detalle={M.ajustes.detalleOtrosPaises}
			activado={otrosPaises}
			alCambiar={(valor) => {
				otrosPaises = valor;
				void onOtrosPaises(valor);
			}}
		/>
	</div>
	<button type="submit" class="boton-principal">{M.comun.botonGuardarCambios}</button>
</form>

<style>
	form,
	.campo {
		display: grid;
		gap: 0.75rem;
	}

	.campo {
		gap: 0.35rem;
	}

	label {
		font-weight: 600;
	}

	input,
	textarea,
	select {
		width: 100%;
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
		font: inherit;
	}

	input,
	select {
		min-height: 44px;
	}

	.ayuda {
		margin: 0;
		color: var(--color-text-secondary);
	}
</style>
