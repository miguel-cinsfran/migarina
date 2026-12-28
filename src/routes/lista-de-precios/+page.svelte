<script lang="ts">
	import { avisar } from '$lib/a11y/avisar.svelte';
	import BotonVolver from '$lib/componentes/BotonVolver.svelte';
	import RenglonesDeFila from '$lib/componentes/RenglonesDeFila.svelte';
	import Compartir from '$lib/componentes/iconos/Compartir.svelte';
	import {
		listarMercanciasConCosto,
		listarRecetasConPrecio,
		obtenerAjustes,
		seVende
	} from '$lib/datos/consultas';
	import { enVivo } from '$lib/datos/vivo.svelte';
	import { formatear } from '$lib/dominio/dinero';
	import { compartirTexto } from '$lib/interfaz/compartir';
	import { M } from '$lib/mensajes/ui';
	import { sonido } from '$lib/sonido/sonido';

	const ajustes = enVivo('ajustes', obtenerAjustes);
	const recetasVivas = enVivo('recetas', listarRecetasConPrecio);
	const mercanciasVivas = enVivo('mercancias', listarMercanciasConCosto);

	let moneda = $derived(ajustes.valor?.moneda ?? null);
	let recetas = $derived(
		(recetasVivas.valor ?? [])
			.filter(
				(receta) =>
					seVende(receta) &&
					(receta.precioPiezaCentavos !== null || (receta.presentaciones?.length ?? 0) > 0)
			)
			.map((receta) => ({
				id: receta.id,
				nombre: receta.nombre,
				precioCentavos: receta.precioPiezaCentavos,
				presentaciones: receta.presentaciones?.map((presentacion) => ({
					nombre: presentacion.nombre,
					precioCentavos: presentacion.precioCentavos
				}))
			}))
	);
	let mercancias = $derived(
		(mercanciasVivas.valor ?? [])
			.filter((mercancia) => mercancia.precioVentaCentavos !== null)
			.map((mercancia) => ({
				id: mercancia.id,
				nombre: mercancia.nombre,
				precioCentavos: mercancia.precioVentaCentavos!
			}))
	);
	let sinFilas = $derived(recetas.length === 0 && mercancias.length === 0);
	let compartiendo = $state(false);

	function precioDe(centavos: number): string {
		return formatear(centavos, moneda!);
	}

	async function compartir() {
		if (compartiendo || !moneda || sinFilas) return;
		compartiendo = true;
		try {
			const resultado = await compartirTexto(
				M.listaDePrecios.textoParaCompartir(
					{ recetas, mercancias },
					moneda,
					ajustes.valor?.negocio?.nombre
				)
			);
			if (resultado === 'copiado' || resultado === 'compartido') sonido.reproducir('compartido');
			if (resultado === 'copiado') avisar(M.listaDePrecios.copiada);
			else if (resultado === 'fallo') {
				avisar(M.listaDePrecios.errorCompartir, 'error');
				sonido.reproducir('error');
			}
		} finally {
			compartiendo = false;
		}
	}
</script>

<svelte:head><title>{M.comun.tituloDe(M.listaDePrecios.titulo)}</title></svelte:head>

<div class="pantalla">
	<BotonVolver destino="/pedidos" seccion={M.barra.nombres.pedidos} />
	<h1 tabindex="-1">{M.listaDePrecios.titulo}</h1>
	{#if ajustes.valor && recetasVivas.valor && mercanciasVivas.valor}
		{#if sinFilas}
			<p>{M.listaDePrecios.vacia}</p>
		{:else}
			{#if recetas.length > 0}
				<section>
					<h2>{M.listaDePrecios.recetasTitulo}</h2>
					<ul class="bloque">
						{#each recetas as receta (receta.id)}
							{#if receta.precioCentavos !== null}
								<li>
									<span class="texto-encima"
										>{M.listaDePrecios.lineaReceta(
											receta.nombre,
											precioDe(receta.precioCentavos)
										)}</span
									>
									<span class="visible" aria-hidden="true">
										<RenglonesDeFila
											texto={receta.nombre}
											precio={precioDe(receta.precioCentavos)}
											importe={{
												valor: precioDe(receta.precioCentavos),
												nota: M.renglones.porPieza
											}}
										/>
									</span>
								</li>
							{/if}
							{#each receta.presentaciones ?? [] as presentacion (presentacion.nombre)}
								{@const precio = precioDe(presentacion.precioCentavos)}
								<li>
									<span class="texto-encima"
										>{M.listaDePrecios.lineaPresentacion(
											receta.nombre,
											presentacion.nombre,
											precio
										)}</span
									>
									<span class="visible" aria-hidden="true">
										<RenglonesDeFila texto={receta.nombre} detalle={presentacion.nombre} {precio} />
									</span>
								</li>
							{/each}
						{/each}
					</ul>
				</section>
			{/if}
			{#if mercancias.length > 0}
				<section>
					<h2>{M.listaDePrecios.mercanciasTitulo}</h2>
					<ul class="bloque">
						{#each mercancias as mercancia (mercancia.id)}
							{@const precio = precioDe(mercancia.precioCentavos)}
							<li>
								<span class="texto-encima"
									>{M.listaDePrecios.lineaMercancia(mercancia.nombre, precio)}</span
								>
								<span class="visible" aria-hidden="true">
									<RenglonesDeFila
										texto={mercancia.nombre}
										{precio}
										importe={{ valor: precio, nota: M.renglones.porUnidad }}
									/>
								</span>
							</li>
						{/each}
					</ul>
				</section>
			{/if}
			<button type="button" class="boton-principal" onclick={compartir}
				><Compartir tamano="1.25em" />{M.listaDePrecios.botonCompartir}</button
			>
		{/if}
	{:else}
		<p>{M.listaDePrecios.cargando}</p>
	{/if}
</div>

<style>
	section {
		display: grid;
		gap: 0.75rem;
	}

	h1,
	h2,
	p {
		margin: 0;
	}

	li {
		position: relative;
		padding: 0.7rem 0.9rem;
		line-height: 1.45;
	}

	.visible {
		display: flex;
	}
</style>
