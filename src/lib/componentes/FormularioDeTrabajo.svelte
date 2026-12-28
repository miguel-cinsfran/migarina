<script lang="ts">
	import { tick } from 'svelte';
	import { interpretarCantidad, interpretarMonto } from '$lib/dominio/entrada';
	import type { Moneda, Trabajo } from '$lib/dominio/tipos';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';
	import CampoNumerico from './CampoNumerico.svelte';

	let {
		trabajo,
		moneda,
		onGuardado
	}: {
		trabajo?: Trabajo;
		moneda: Moneda;
		onGuardado: (trabajo?: Trabajo) => void | Promise<void>;
	} = $props();

	let porHora = $state('');
	let gastosDelMes = $state('');
	let horas = $state('');
	let arranqueAplicado = false;
	$effect.pre(() => {
		if (!arranqueAplicado && trabajo) {
			arranqueAplicado = true;
			porHora = (trabajo.porHoraCentavos / 10 ** moneda.decimales).toFixed(moneda.decimales);
			gastosDelMes = (trabajo.gastosDelMesCentavos / 10 ** moneda.decimales).toFixed(
				moneda.decimales
			);
			horas = String(trabajo.horasDelMes);
		}
	});
	let errores = $state<Record<string, string>>({});

	async function guardar() {
		const vacio = !porHora.trim() && !gastosDelMes.trim() && !horas.trim();
		const porHoraCentavos = porHora.trim() ? interpretarMonto(porHora, moneda.decimales) : 0;
		const gastosDelMesCentavos = gastosDelMes.trim()
			? interpretarMonto(gastosDelMes, moneda.decimales)
			: 0;
		const horasDelMes = horas.trim() ? interpretarCantidad(horas) : null;
		const nuevos: Record<string, string> = {};
		if (porHoraCentavos === null) nuevos['por-hora'] = M.comun.errorPrecioValido;
		if (gastosDelMesCentavos === null) nuevos['gastos-del-mes'] = M.comun.errorPrecioValido;
		if (horas.trim() && horasDelMes === null)
			nuevos['horas-del-mes'] = M.comun.errorCantidadPositiva;
		else if (gastosDelMesCentavos !== null && gastosDelMesCentavos > 0 && !horas.trim())
			nuevos['horas-del-mes'] = M.ajustes.errorHorasDelMes;
		errores = nuevos;
		const primero = ['por-hora', 'gastos-del-mes', 'horas-del-mes'].find((id) => nuevos[id]);
		if (primero) {
			sonido.reproducir('error');
			await tick();
			document.getElementById(primero)?.focus();
			return;
		}
		if (vacio) await onGuardado(undefined);
		else
			await onGuardado({
				porHoraCentavos: porHoraCentavos ?? 0,
				gastosDelMesCentavos: gastosDelMesCentavos ?? 0,
				horasDelMes: horasDelMes ?? 0
			});
	}
</script>

<section aria-label={M.ajustes.trabajoTitulo}>
	<form
		novalidate
		onsubmit={(evento) => {
			evento.preventDefault();
			void guardar();
		}}
	>
		<CampoNumerico
			etiqueta={M.ajustes.etiquetaPorHora}
			identificador="por-hora"
			teclado="decimal"
			bind:valor={porHora}
			mensajeError={errores['por-hora'] ?? ''}
		/>
		<CampoNumerico
			etiqueta={M.ajustes.etiquetaGastosDelMes}
			identificador="gastos-del-mes"
			teclado="decimal"
			ayuda={M.ajustes.ayudaGastosDelMes}
			bind:valor={gastosDelMes}
			mensajeError={errores['gastos-del-mes'] ?? ''}
		/>
		<CampoNumerico
			etiqueta={M.ajustes.etiquetaHorasDelMes}
			identificador="horas-del-mes"
			teclado="decimal"
			bind:valor={horas}
			mensajeError={errores['horas-del-mes'] ?? ''}
		/>
		<button type="submit" class="boton-principal">{M.comun.botonGuardarCambios}</button>
	</form>
</section>

<style>
	section,
	form {
		display: grid;
		gap: 0.75rem;
	}
	form {
		gap: 1rem;
	}
</style>
