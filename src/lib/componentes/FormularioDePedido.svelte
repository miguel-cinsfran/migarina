<script lang="ts">
	import { tick } from 'svelte';
	import { BorradorDeFormulario } from '$lib/borradores/borrador-de-formulario.svelte';
	import type { CamposDeBorrador } from '$lib/borradores/borrador';
	import { interpretarMonto } from '$lib/dominio/entrada';
	import type { Cliente } from '$lib/datos/db';
	import type { Moneda } from '$lib/dominio/tipos';
	import { guardarConNombre } from '$lib/interfaz/guardar-con-nombre';
	import { M } from '$lib/mensajes/ui';
	import AvisoDeBorrador from './AvisoDeBorrador.svelte';
	import CampoNumerico from './CampoNumerico.svelte';

	export type ClienteDePedido =
		| { tipo: 'ninguno' }
		| { tipo: 'existente'; id: string }
		| { tipo: 'nuevo'; nombre: string; telefono: string };
	export type DatosDePedidoNuevo = {
		cliente: ClienteDePedido;
		fechaEntrega: string;
		horaEntrega: string;
		lugarEntrega: string;
		envioCentavos: number;
		adelantoCentavos: number;
		notas: string;
		repiteCada?: 1 | 2;
	};
	export type InicialDePedido = {
		clienteId: string | null;
		fechaEntrega: string;
		horaEntrega?: string;
		lugarEntrega?: string;
		envioCentavos?: number;
		adelantoCentavos?: number;
		notas: string;
		repiteCada?: 1 | 2;
	};

	let {
		clientes,
		moneda,
		inicial,
		conAdelanto = false,
		nombreAccesible = M.pedidos.nuevoPedido,
		textoBoton,
		borrador,
		onGuardado,
		alFallar
	}: {
		clientes: Cliente[];
		moneda: Moneda;
		inicial?: InicialDePedido;
		conAdelanto?: boolean;
		nombreAccesible?: string;
		textoBoton: string;
		borrador?: string;
		onGuardado: (datos: DatosDePedidoNuevo) => void | Promise<void>;
		alFallar?: () => void;
	} = $props();

	// '' es sin cliente y 'nuevo' abre los campos del cliente nuevo.
	let seleccion = $state('');
	let nombreNuevo = $state('');
	let telefonoNuevo = $state('');
	let fecha = $state('');
	let hora = $state('');
	let repite = $state('');
	let lugar = $state('');
	let envio = $state('');
	let adelanto = $state('');
	let notas = $state('');
	let errores = $state<Record<string, string>>({});
	let clienteDeLaDireccion = $derived(inicial?.clienteId ?? null);
	let esNuevo = $derived(seleccion === 'nuevo');
	let arranqueAplicado = false;

	const borradorDeFormulario = new BorradorDeFormulario({
		nombre: () => borrador,
		permiteRecuperar: (campos) =>
			clienteDeLaDireccion === null || campos.seleccion === clienteDeLaDireccion,
		leer: () => ({
			seleccion,
			nombreNuevo,
			telefonoNuevo,
			fecha,
			hora,
			repite,
			lugar,
			envio,
			adelanto,
			notas
		}),
		escribir: (campos: CamposDeBorrador) => {
			const clienteDelBorrador = campos.seleccion ?? '';
			seleccion =
				clienteDeLaDireccion ??
				(clienteDelBorrador === '' ||
				clienteDelBorrador === 'nuevo' ||
				clientes.some((cliente) => cliente.id === clienteDelBorrador)
					? clienteDelBorrador
					: '');
			nombreNuevo = campos.nombreNuevo ?? '';
			telefonoNuevo = campos.telefonoNuevo ?? '';
			fecha = campos.fecha ?? '';
			hora = campos.hora ?? '';
			repite = campos.repite ?? '';
			lugar = campos.lugar ?? '';
			envio = campos.envio ?? '';
			adelanto = campos.adelanto ?? '';
			notas = campos.notas ?? '';
		}
	});

	// El arranque se toma una sola vez: después el formulario es dueño de sus campos.
	$effect.pre(() => {
		if (arranqueAplicado) return;
		arranqueAplicado = true;
		if (inicial) {
			seleccion = clienteDeLaDireccion ?? '';
			fecha = inicial.fechaEntrega;
			hora = inicial.horaEntrega ?? '';
			repite = inicial.repiteCada === undefined ? '' : String(inicial.repiteCada);
			lugar = inicial.lugarEntrega ?? '';
			envio =
				(inicial.envioCentavos ?? 0) > 0
					? String(inicial.envioCentavos! / 10 ** moneda.decimales)
					: '';
			adelanto =
				conAdelanto && (inicial.adelantoCentavos ?? 0) > 0
					? String(inicial.adelantoCentavos! / 10 ** moneda.decimales)
					: '';
			notas = inicial.notas;
		}
		borradorDeFormulario.iniciar();
	});

	function empezarDeCero() {
		errores = {};
		void borradorDeFormulario.empezarDeCero(() => {
			document.getElementById('pedido-cliente')?.focus();
		});
	}

	async function guardar(evento: SubmitEvent) {
		evento.preventDefault();
		const nuevos: Record<string, string> = {};
		const nombre = nombreNuevo.trim();
		const textoEnvio = envio.trim();
		const envioInterpretado =
			textoEnvio === '' ? 0 : interpretarMonto(textoEnvio, moneda.decimales);
		const textoAdelanto = adelanto.trim();
		const adelantoInterpretado = !conAdelanto
			? 0
			: textoAdelanto === ''
				? 0
				: interpretarMonto(textoAdelanto, moneda.decimales);
		if (esNuevo && !nombre) nuevos.nombre = M.pedidos.errorNombreCliente;
		if (envioInterpretado === null) nuevos.envio = M.pedidos.errorMonto;
		if (adelantoInterpretado === null) nuevos.adelanto = M.pedidos.errorMonto;
		errores = nuevos;
		if (
			Object.keys(nuevos).length > 0 ||
			envioInterpretado === null ||
			adelantoInterpretado === null
		) {
			alFallar?.();
			await tick();
			if (errores.nombre) document.getElementById('pedido-nombre')?.focus();
			else if (errores.envio) document.getElementById('pedido-envio')?.focus();
			else document.getElementById('pedido-adelanto')?.focus();
			return;
		}
		const cliente: ClienteDePedido =
			seleccion === ''
				? { tipo: 'ninguno' }
				: esNuevo
					? { tipo: 'nuevo', nombre, telefono: telefonoNuevo.trim() }
					: { tipo: 'existente', id: seleccion };
		const repiteCada = fecha === '' || repite === '' ? undefined : (Number(repite) as 1 | 2);
		if (
			await guardarConNombre(() =>
				onGuardado({
					cliente,
					fechaEntrega: fecha,
					horaEntrega: fecha === '' ? '' : hora,
					lugarEntrega: lugar.trim(),
					envioCentavos: envioInterpretado,
					adelantoCentavos: adelantoInterpretado,
					notas,
					...(repiteCada === undefined ? {} : { repiteCada })
				})
			)
		) {
			errores.nombre = M.clientes.errorNombreRepetido;
			alFallar?.();
			await tick();
			document.getElementById('pedido-nombre')?.focus();
			return;
		}
		errores = {};
		void borradorDeFormulario.alGuardar();
	}
</script>

<form novalidate onsubmit={guardar} aria-label={nombreAccesible}>
	{#if borradorDeFormulario.recuperado}
		<AvisoDeBorrador onEmpezarDeCero={empezarDeCero} />
	{/if}
	<p class="nota">{M.fichaDePedido.camposVacios}</p>
	<div class="campos">
		<div class="campo">
			<label for="pedido-cliente" id="pedido-cliente-etiqueta" aria-hidden="true"
				>{M.pedidos.etiquetaCliente}</label
			>
			<select id="pedido-cliente" bind:value={seleccion} aria-labelledby="pedido-cliente-etiqueta">
				<option value="">{M.pedidos.sinCliente}</option>
				{#each clientes as cliente (cliente.id)}
					<option value={cliente.id}>{cliente.nombre}</option>
				{/each}
				<option value="nuevo">{M.pedidos.opcionClienteNuevo}</option>
			</select>
		</div>
		{#if esNuevo}
			<div class="campo">
				<label for="pedido-nombre" id="pedido-nombre-etiqueta" aria-hidden="true"
					>{M.pedidos.etiquetaNombreCliente}</label
				>
				<input
					id="pedido-nombre"
					type="text"
					bind:value={nombreNuevo}
					aria-labelledby="pedido-nombre-etiqueta"
					aria-invalid={errores.nombre ? 'true' : undefined}
					aria-describedby={errores.nombre ? 'pedido-nombre-error' : undefined}
				/>
				{#if errores.nombre}<p id="pedido-nombre-error" class="error">{errores.nombre}</p>{/if}
			</div>
			<div class="campo">
				<label for="pedido-telefono" id="pedido-telefono-etiqueta" aria-hidden="true"
					>{M.clientes.etiquetaTelefono}</label
				>
				<input
					id="pedido-telefono"
					type="tel"
					inputmode="tel"
					autocomplete="off"
					bind:value={telefonoNuevo}
					aria-labelledby="pedido-telefono-etiqueta"
				/>
			</div>
		{/if}
		<div class="campo">
			<label for="pedido-fecha" id="pedido-fecha-etiqueta" aria-hidden="true"
				>{M.pedidos.etiquetaFecha}</label
			>
			<input
				id="pedido-fecha"
				type="date"
				bind:value={fecha}
				aria-labelledby="pedido-fecha-etiqueta"
			/>
		</div>
		{#if fecha !== ''}
			<div class="campo">
				<label for="pedido-hora" id="pedido-hora-etiqueta" aria-hidden="true"
					>{M.pedidos.etiquetaHora}</label
				>
				<input
					id="pedido-hora"
					type="time"
					bind:value={hora}
					aria-labelledby="pedido-hora-etiqueta"
				/>
			</div>
			<div class="campo">
				<label for="pedido-repite" id="pedido-repite-etiqueta" aria-hidden="true"
					>{M.pedidos.etiquetaRepite}</label
				>
				<select id="pedido-repite" bind:value={repite} aria-labelledby="pedido-repite-etiqueta">
					<option value="">{M.pedidos.opcionNoSeRepite}</option>
					<option value="1">{M.pedidos.opcionCadaSemana}</option>
					<option value="2">{M.pedidos.opcionCadaDosSemanas}</option>
				</select>
			</div>
		{/if}
		<div class="campo">
			<label for="pedido-lugar" id="pedido-lugar-etiqueta" aria-hidden="true"
				>{M.pedidos.etiquetaLugar}</label
			>
			<input
				id="pedido-lugar"
				type="text"
				bind:value={lugar}
				aria-labelledby="pedido-lugar-etiqueta"
			/>
		</div>
		<CampoNumerico
			etiqueta={M.pedidos.etiquetaEnvio}
			identificador="pedido-envio"
			teclado="decimal"
			bind:valor={envio}
			mensajeError={errores.envio ?? ''}
		/>
		{#if conAdelanto}
			<CampoNumerico
				etiqueta={M.pedidos.etiquetaAdelanto}
				identificador="pedido-adelanto"
				teclado="decimal"
				bind:valor={adelanto}
				mensajeError={errores.adelanto ?? ''}
			/>
		{/if}
		<div class="campo">
			<label for="pedido-notas" id="pedido-notas-etiqueta" aria-hidden="true"
				>{M.pedidos.etiquetaNotas}</label
			>
			<textarea
				id="pedido-notas"
				rows="3"
				bind:value={notas}
				aria-labelledby="pedido-notas-etiqueta"></textarea>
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

	.nota {
		margin: 0;
		color: var(--color-text-secondary);
	}

	label {
		font-weight: 600;
	}

	input,
	select,
	textarea {
		min-height: 44px;
		font: inherit;
	}

	input,
	select,
	textarea {
		padding: 0.55rem 0.7rem;
		border: 1px solid var(--color-borde-fuerte);
		border-radius: var(--radio-control);
		background: var(--color-surface-raised);
		color: var(--color-text-primary);
	}

	textarea {
		width: 100%;
		resize: vertical;
	}

	.error {
		margin: 0;
		color: var(--color-error);
	}
</style>
