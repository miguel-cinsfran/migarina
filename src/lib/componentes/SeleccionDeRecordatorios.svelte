<script lang="ts">
	import type { Recordatorios } from '$lib/datos/db';
	import {
		completarRecordatorios,
		type DiasDeEntregas,
		type SonidoDeAviso
	} from '$lib/dominio/recordatorios';
	import { migaSeMuestra } from '$lib/miga/presencia';
	import { M } from '$lib/mensajes/ui';
	import CampoDeHora from './CampoDeHora.svelte';
	import FilaInterruptor from './FilaInterruptor.svelte';
	import GrupoDeOpciones from './GrupoDeOpciones.svelte';

	let {
		recordatorios,
		onCambiar
	}: {
		recordatorios: Recordatorios;
		onCambiar: (cambio: Partial<Recordatorios>) => void | Promise<void>;
	} = $props();

	let completo = $derived(completarRecordatorios(recordatorios));
	let conMiga = $derived(migaSeMuestra());
	let algunEncendido = $derived(
		recordatorios.entregas || recordatorios.cobros || recordatorios.respaldo
	);

	const opcionesDias = [
		{ valor: 'antes', etiqueta: M.recordatorios.antesEtiqueta },
		{ valor: 'mismo', etiqueta: M.recordatorios.mismoEtiqueta },
		{ valor: 'ambos', etiqueta: M.recordatorios.ambosEtiqueta }
	];
	const opcionesSonido = [
		{ valor: 'agudos', etiqueta: M.recordatorios.sonido.agudosEtiqueta },
		{ valor: 'largo', etiqueta: M.recordatorios.sonido.largoEtiqueta },
		{ valor: 'cerca', etiqueta: M.recordatorios.sonido.cercaEtiqueta },
		{ valor: 'telefono', etiqueta: M.recordatorios.sonido.telefonoEtiqueta }
	];
</script>

<section aria-label={M.recordatorios.titulo}>
	<div class="bloque">
		<div>
			<FilaInterruptor
				nombre={M.recordatorios.entregasTitulo}
				detalle={M.recordatorios.entregasDetalle(completo.diasEntregas, completo.horaEntregas)}
				activado={recordatorios.entregas}
				alCambiar={(valor) => void onCambiar({ entregas: valor })}
			/>
			{#if recordatorios.entregas}
				<div class="opciones">
					<CampoDeHora
						etiqueta={M.recordatorios.horaEntregasEtiqueta}
						identificador="hora-entregas"
						valor={completo.horaEntregas}
						alCambiar={(hora) => void onCambiar({ horaEntregas: hora })}
					/>
					<GrupoDeOpciones
						leyenda={M.recordatorios.diasEntregasLeyenda}
						nombre="dias-entregas"
						opciones={opcionesDias}
						valor={completo.diasEntregas}
						alCambiar={(nuevo) => void onCambiar({ diasEntregas: nuevo as DiasDeEntregas })}
					/>
				</div>
			{/if}
		</div>
		<div>
			<FilaInterruptor
				nombre={M.recordatorios.cobrosTitulo}
				detalle={M.recordatorios.cobrosDetalle(completo.diaCobros, completo.horaCobros)}
				activado={recordatorios.cobros}
				alCambiar={(valor) => void onCambiar({ cobros: valor })}
			/>
			{#if recordatorios.cobros}
				<div class="opciones">
					<div class="campo">
						<label for="dia-cobros" id="dia-cobros-etiqueta" aria-hidden="true"
							>{M.recordatorios.diaCobrosLeyenda}</label
						>
						<select
							id="dia-cobros"
							value={String(completo.diaCobros)}
							aria-labelledby="dia-cobros-etiqueta"
							onchange={(evento) =>
								void onCambiar({
									diaCobros: Number((evento.currentTarget as HTMLSelectElement).value)
								})}
						>
							{#each M.recordatorios.diasDeLaSemana as dia (dia.valor)}
								<option value={String(dia.valor)}>{dia.etiqueta}</option>
							{/each}
						</select>
					</div>
					<CampoDeHora
						etiqueta={M.recordatorios.horaCobrosEtiqueta}
						identificador="hora-cobros"
						valor={completo.horaCobros}
						alCambiar={(hora) => void onCambiar({ horaCobros: hora })}
					/>
				</div>
			{/if}
		</div>
		<div>
			<FilaInterruptor
				nombre={M.recordatorios.respaldoTitulo}
				detalle={M.recordatorios.respaldoDetalle(completo.horaRespaldo)}
				activado={recordatorios.respaldo}
				alCambiar={(valor) => void onCambiar({ respaldo: valor })}
			/>
			{#if recordatorios.respaldo}
				<div class="opciones">
					<CampoDeHora
						etiqueta={M.recordatorios.horaRespaldoEtiqueta}
						identificador="hora-respaldo"
						valor={completo.horaRespaldo}
						alCambiar={(hora) => void onCambiar({ horaRespaldo: hora })}
					/>
				</div>
			{/if}
		</div>
		{#if algunEncendido && conMiga}
			<div class="opciones">
				<GrupoDeOpciones
					leyenda={M.recordatorios.sonidoLeyenda}
					nombre="sonido-recordatorios"
					opciones={opcionesSonido}
					valor={completo.sonido}
					alCambiar={(nuevo) => void onCambiar({ sonido: nuevo as SonidoDeAviso })}
				/>
			</div>
		{/if}
	</div>
</section>

<style>
	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	.opciones {
		display: grid;
		gap: 1rem;
		padding: 0.75rem 0.85rem 1rem;
		border-top: 1px solid var(--color-borde);
	}

	.campo {
		display: grid;
		gap: 0.35rem;
	}

	label {
		font-weight: 600;
	}

	select {
		min-height: 44px;
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
		font: inherit;
	}
</style>
