<script lang="ts">
	import { onMount } from 'svelte';
	import {
		REPOSO_MS,
		type AccesorioMiga,
		type GestoMiga,
		type SuenoDeMiga
	} from '$lib/dominio/miga';
	import './gestos-de-gata.css';

	let {
		tamano = '4.5rem',
		gesto = null,
		accesorio = null,
		postura = 'despierta',
		quieta = false
	}: {
		tamano?: string;
		gesto?: GestoMiga | null;
		accesorio?: AccesorioMiga | null;
		postura?: SuenoDeMiga;
		quieta?: boolean;
	} = $props();

	const id = $props.id();
	let dibujo: SVGSVGElement;
	let aLaVista = $state(true);
	let reposa = $state(false);

	onMount(() => {
		if (typeof IntersectionObserver === 'undefined') return;
		const observador = new IntersectionObserver(
			(entradas) => {
				aLaVista = entradas[0]?.isIntersecting ?? false;
			},
			{ threshold: 0 }
		);
		observador.observe(dibujo);
		return () => observador.disconnect();
	});

	$effect(() => {
		const situacion = { gesto, postura, aLaVista };
		if (situacion.gesto !== null || !situacion.aLaVista) {
			reposa = !situacion.aLaVista && situacion.gesto === null;
			return;
		}
		reposa = false;
		const temporizador = setTimeout(() => {
			reposa = true;
		}, REPOSO_MS);
		return () => clearTimeout(temporizador);
	});
</script>

<svg
	bind:this={dibujo}
	class="gata {gesto ? `gesto-${gesto}` : ''}"
	class:adormilada={postura === 'adormilada'}
	class:acostada={postura === 'acostada' || postura === 'dormida'}
	class:dormida={postura === 'dormida'}
	class:quieta
	class:reposa
	viewBox="0 0 120 96"
	aria-hidden="true"
	focusable="false"
	style:--tamano-gata={tamano}
	style:--recorte-cara="url(#{id}-cara)"
	style:--recorte-cuerpo="url(#{id}-cuerpo)"
>
	<defs
		><clipPath id="{id}-cara"><ellipse cx="58" cy="38.5" rx="21.6" ry="19.1" /></clipPath><clipPath
			id="{id}-cuerpo"><ellipse cx="58" cy="71" rx="19.1" ry="17.1" /></clipPath
		></defs
	>
	<g class="gata-entera">
		<g class="cola-viva">
			<g class="cola">
				<path
					d="M40 80 C25 87 14 74 18 58"
					fill="none"
					stroke="var(--color-miga-contorno)"
					stroke-width="9.6"
				/>
				<path
					d="M40 80 C25 87 14 74 18 58"
					fill="none"
					stroke="var(--color-miga-pelaje)"
					stroke-width="6.4"
				/>
				<path d="M18.2 59 18 58" fill="none" stroke="var(--color-miga-claro)" stroke-width="6.4" />
			</g>
		</g>
		<g class="cuerpo">
			<ellipse
				cx="58"
				cy="71"
				rx="20"
				ry="18"
				fill="var(--color-miga-pelaje)"
				stroke="var(--color-miga-contorno)"
				stroke-width="1.8"
			/>
			<g class="cuerpo-recorte"
				><g class="panza"
					><ellipse cx="58" cy="76" rx="11" ry="11.5" fill="var(--color-miga-claro)" /></g
				>
				<g class="lomo"
					><path
						d="M49 67 Q58 71 67 67 M47.5 75 Q58 79.5 68.5 75 M50 83 Q58 86.5 66 83"
						fill="none"
						stroke="var(--color-miga-rayas)"
						stroke-width="2.8"
					/></g
				></g
			>
			<path
				d="M41.5 66 Q45.5 68 46.5 72 M40.5 75 Q44 77 45.5 80.5"
				fill="none"
				stroke="var(--color-miga-rayas)"
				stroke-width="2.8"
			/>
			<g class="collar">
				<path
					d="M47 58.5 Q58 65.5 69 58.5"
					fill="none"
					stroke="var(--color-miga-collar)"
					stroke-width="4"
				/>
				<g class="cascabel"
					><circle
						cx="58"
						cy="63.6"
						r="3.2"
						fill="var(--color-miga-cascabel)"
						stroke="var(--color-miga-contorno)"
						stroke-width="1.2"
					/></g
				>
			</g>
		</g>
		<g class="patas">
			<g class="pata-izquierda">
				<ellipse
					cx="50.5"
					cy="88"
					rx="6.4"
					ry="4.4"
					fill="var(--color-miga-claro)"
					stroke="var(--color-miga-contorno)"
					stroke-width="1.6"
				/>
			</g>
			<g class="pata-derecha">
				<ellipse
					cx="65.5"
					cy="88"
					rx="6.4"
					ry="4.4"
					fill="var(--color-miga-claro)"
					stroke="var(--color-miga-contorno)"
					stroke-width="1.6"
				/>
			</g>
		</g>
		<g class="cola-enroscada">
			<path
				d="M30 80 C24 92 40 95 60 91.5"
				fill="none"
				stroke="var(--color-miga-contorno)"
				stroke-width="9.6"
			/>
			<path
				d="M30 80 C24 92 40 95 60 91.5"
				fill="none"
				stroke="var(--color-miga-pelaje)"
				stroke-width="6.4"
			/>
			<path d="M59 91.7 60 91.5" fill="none" stroke="var(--color-miga-claro)" stroke-width="6.4" />
		</g><g class="cola-delante">
			<path
				d="M40 80 C25 87 14 74 18 58"
				fill="none"
				stroke="var(--color-miga-contorno)"
				stroke-width="9.6"
			/>
			<path
				d="M40 80 C25 87 14 74 18 58"
				fill="none"
				stroke="var(--color-miga-pelaje)"
				stroke-width="6.4"
			/>
			<path d="M18.2 59 18 58" fill="none" stroke="var(--color-miga-claro)" stroke-width="6.4" />
		</g><g class="cabeza">
			<g class="orejas">
				<g class="oreja-izquierda">
					<path
						d="M39.5 28 Q37 14 40.5 11.5 Q46 12.5 54 20Z"
						fill="var(--color-miga-pelaje)"
						stroke="var(--color-miga-contorno)"
						stroke-width="1.8"
					/>
					<g class="oreja-interior"
						><path
							d="M42.6 24.5 Q41.4 17.5 42.8 16 Q46.4 17.4 50 21Z"
							fill="var(--color-miga-oreja)"
						/></g
					>
				</g>
				<g class="oreja-derecha">
					<path
						d="M76.5 28 Q79 14 75.5 11.5 Q70 12.5 62 20Z"
						fill="var(--color-miga-pelaje)"
						stroke="var(--color-miga-contorno)"
						stroke-width="1.8"
					/>
					<g class="oreja-interior"
						><path
							d="M73.4 24.5 Q74.6 17.5 73.2 16 Q69.6 17.4 66 21Z"
							fill="var(--color-miga-oreja)"
						/></g
					>
				</g>
			</g>
			<ellipse
				cx="58"
				cy="38.5"
				rx="22.5"
				ry="20"
				fill="var(--color-miga-pelaje)"
				stroke="var(--color-miga-contorno)"
				stroke-width="1.8"
			/>
			<path
				d="M52.5 20.6 52 26 M58 19.8 58 26.4 M63.5 20.6 64 26"
				fill="none"
				stroke="var(--color-miga-rayas)"
				stroke-width="2.6"
			/>
			<g class="cara-recorte"
				><g class="cara"
					><g class="ojos">
						<g class="ojo-izquierdo">
							<ellipse cx="49" cy="38.5" rx="5.6" ry="6.2" fill="var(--color-miga-brillo)" />
							<ellipse cx="49" cy="38.8" rx="4.9" ry="5.6" fill="var(--color-miga-ojos)" />
						</g>
						<g class="ojo-derecho">
							<ellipse cx="67" cy="38.5" rx="5.6" ry="6.2" fill="var(--color-miga-brillo)" />
							<ellipse cx="67" cy="38.8" rx="4.9" ry="5.6" fill="var(--color-miga-ojos)" />
						</g>
						<g class="pupilas">
							<g class="pupila-izquierda">
								<ellipse cx="49" cy="39.2" rx="3.5" ry="4.4" fill="var(--color-miga-pupila)" />
								<circle cx="50.6" cy="37" r="1.6" fill="var(--color-miga-brillo)" />
								<circle cx="47.6" cy="41.4" r="0.8" fill="var(--color-miga-brillo)" />
							</g>
							<g class="pupila-derecha">
								<ellipse cx="67" cy="39.2" rx="3.5" ry="4.4" fill="var(--color-miga-pupila)" />
								<circle cx="68.6" cy="37" r="1.6" fill="var(--color-miga-brillo)" />
								<circle cx="65.6" cy="41.4" r="0.8" fill="var(--color-miga-brillo)" />
							</g>
						</g>
					</g>
					<g class="parpados">
						<path
							class="parpado-izquierdo"
							d="M44 39 Q49 43 54 39"
							fill="none"
							stroke="var(--color-miga-pupila)"
							stroke-width="2.4"
						/>
						<path
							class="parpado-derecho"
							d="M62 39 Q67 43 72 39"
							fill="none"
							stroke="var(--color-miga-pupila)"
							stroke-width="2.4"
						/>
					</g>
					<g class="ojos-felices">
						<path
							d="M44 41.5 Q49 34 54 41.5 M62 41.5 Q67 34 72 41.5"
							fill="none"
							stroke="var(--color-miga-pupila)"
							stroke-width="2.6"
						/>
					</g>
					<ellipse cx="58" cy="47.4" rx="9.5" ry="6.6" fill="var(--color-miga-claro)" />
					<path
						d="M55.6 44.6 Q58 43.8 60.4 44.6 Q59.6 47 58 47.4 Q56.4 47 55.6 44.6Z"
						fill="var(--color-miga-nariz)"
					/>
					<path
						d="M58 47.4 58 49 M58 49 Q55.4 51.6 53.4 49.6 M58 49 Q60.6 51.6 62.6 49.6"
						fill="none"
						stroke="var(--color-miga-pupila)"
						stroke-width="1.4"
					/>
					<g class="boca-abierta">
						<ellipse cx="58" cy="51.6" rx="4.2" ry="4.8" fill="var(--color-miga-pupila)" />
						<ellipse cx="58" cy="54" rx="2.8" ry="2" fill="var(--color-miga-nariz)" />
					</g>
					<g class="lengua">
						<ellipse cx="58" cy="52" rx="2.6" ry="3" fill="var(--color-miga-nariz)" />
					</g>
					<g class="mejillas">
						<ellipse
							cx="42.6"
							cy="46.6"
							rx="3.9"
							ry="2.5"
							fill="var(--color-miga-mejillas)"
							opacity="0.75"
						/>
						<ellipse
							cx="73.4"
							cy="46.6"
							rx="3.9"
							ry="2.5"
							fill="var(--color-miga-mejillas)"
							opacity="0.75"
						/>
					</g>
				</g></g
			><g class="bigotes">
				<path
					d="M41 49 31 47.4 M41.6 51.6 32.4 53.4 M75 49 85 47.4 M74.4 51.6 83.6 53.4"
					fill="none"
					stroke="var(--color-borde-fuerte)"
					stroke-width="1.3"
				/>
			</g>
		</g>
		<g class="brazo">
			<path
				d="M72 74 Q82 66 84 54"
				fill="none"
				stroke="var(--color-miga-contorno)"
				stroke-width="11.6"
			/>
			<path
				d="M72 74 Q82 66 84 54"
				fill="none"
				stroke="var(--color-miga-pelaje)"
				stroke-width="9"
			/>
			<ellipse
				cx="84"
				cy="53"
				rx="6"
				ry="5.5"
				fill="var(--color-miga-claro)"
				stroke="var(--color-miga-contorno)"
				stroke-width="1.6"
			/>
		</g>
		<g class="galleta">
			<circle
				cx="58"
				cy="60"
				r="9"
				fill="var(--color-miga-carton)"
				stroke="var(--color-miga-contorno)"
				stroke-width="1.4"
			/>
			<circle cx="55" cy="58" r="1.5" fill="var(--color-miga-rayas)" />
			<circle cx="61" cy="59" r="1.5" fill="var(--color-miga-rayas)" />
			<circle cx="57" cy="63" r="1.5" fill="var(--color-miga-rayas)" />
		</g>
		<g class="miguitas">
			<circle cx="52" cy="66" r="1.4" fill="var(--color-miga-carton)" />
			<circle cx="59" cy="68" r="1.4" fill="var(--color-miga-carton)" />
			<circle cx="65" cy="66" r="1.4" fill="var(--color-miga-carton)" />
		</g>
	</g>
	<g class="mariposa">
		<ellipse cx="0" cy="1" rx="1.5" ry="6" fill="var(--color-miga-pupila)" />
		<ellipse
			cx="-6"
			cy="-3"
			rx="6"
			ry="7"
			transform="rotate(-20 -6 -3)"
			fill="var(--color-miga-ovillo)"
		/>
		<ellipse
			cx="6"
			cy="-3"
			rx="6"
			ry="7"
			transform="rotate(20 6 -3)"
			fill="var(--color-miga-ovillo)"
		/>
		<ellipse
			cx="-3.5"
			cy="4"
			rx="4"
			ry="5"
			transform="rotate(-15 -3.5 4)"
			fill="var(--color-miga-ovillo)"
		/>
		<ellipse
			cx="3.5"
			cy="4"
			rx="4"
			ry="5"
			transform="rotate(15 3.5 4)"
			fill="var(--color-miga-ovillo)"
		/>
		<path
			d="M0 -4 0 5 M0 -4 Q-2 -7 -3 -7 M0 -4 Q2 -7 3 -7"
			fill="none"
			stroke="var(--color-borde-fuerte)"
			stroke-width="1.4"
		/>
	</g>
	<g class="zetas">
		<path
			class="zeta-uno"
			d="M78 24 84 24 78 30 84 30"
			fill="none"
			stroke="var(--color-borde-fuerte)"
			stroke-width="1.4"
		/>
		<path
			class="zeta-dos"
			d="M86 14 94 14 86 23 94 23"
			fill="none"
			stroke="var(--color-borde-fuerte)"
			stroke-width="1.8"
		/>
		<path
			class="zeta-tres"
			d="M96 2 106 2 96 14 106 14"
			fill="none"
			stroke="var(--color-borde-fuerte)"
			stroke-width="2.2"
		/>
	</g>
	{#if accesorio === 'canasta'}
		<g class="accesorio" data-accesorio="canasta">
			<path
				d="M93 72 Q100 58 107 72"
				fill="none"
				stroke="var(--color-miga-madera)"
				stroke-width="2.5"
			/>
			<path d="M88 72 112 72 108 90 92 90Z" fill="var(--color-miga-madera)" />
			<path
				d="M90 79 110 79 M91 85 109 85"
				fill="none"
				stroke="var(--color-miga-claro)"
				stroke-width="1.6"
			/>
		</g>
	{:else if accesorio === 'harina'}
		<g class="accesorio" data-accesorio="harina">
			<path d="M90 66 110 66 112 91 88 91Z" fill="var(--color-miga-carton)" />
			<path d="M92 58 108 58 110 66 90 66Z" fill="var(--color-miga-carton)" />
			<path d="M90 66 110 66" fill="none" stroke="var(--color-miga-contorno)" stroke-width="1.5" />
		</g>
	{:else if accesorio === 'cuchara'}
		<g class="accesorio" data-accesorio="cuchara">
			<path
				d="M105 92 Q102 82 99 72"
				fill="none"
				stroke="var(--color-miga-madera)"
				stroke-width="4"
			/>
			<ellipse
				cx="97"
				cy="66"
				rx="6"
				ry="8"
				transform="rotate(-18 97 66)"
				fill="var(--color-miga-madera)"
			/>
		</g>
	{:else if accesorio === 'caja'}
		<g class="accesorio" data-accesorio="caja">
			<path d="M88 72 112 72 110 91 90 91Z" fill="var(--color-miga-carton)" />
			<path d="M88 72 85 62 100 68Z" fill="var(--color-miga-carton)" />
			<path d="M112 72 115 62 100 68Z" fill="var(--color-miga-carton)" />
			<path
				d="M88 72 100 68 112 72"
				fill="none"
				stroke="var(--color-miga-contorno)"
				stroke-width="1.5"
			/>
		</g>
	{:else if accesorio === 'ovillo'}
		<g class="accesorio" data-accesorio="ovillo">
			<circle cx="100" cy="78" r="14" fill="var(--color-miga-ovillo)" />
			<path
				d="M90 71 Q100 75 110 71 M87 78 Q100 84 113 78 M90 85 Q100 89 110 85 M113 86 Q116 91 114 93"
				fill="none"
				stroke="var(--color-miga-contorno)"
				stroke-width="1.5"
			/>
		</g>
	{/if}
	<g class="corazon-uno" transform="translate(24 10)">
		<path
			class="corazon"
			d="M0 6 C-3.5 3.5 -4.5 1 -3.5 -1 C-2.5 -2.5 -1 -2 0 0 C1 -2 2.5 -2.5 3.5 -1 C4.5 1 3.5 3.5 0 6Z"
			fill="var(--color-miga-ovillo)"
		/>
	</g>
	<g class="corazon-dos" transform="translate(86 8)">
		<path
			class="corazon"
			d="M0 6 C-3.5 3.5 -4.5 1 -3.5 -1 C-2.5 -2.5 -1 -2 0 0 C1 -2 2.5 -2.5 3.5 -1 C4.5 1 3.5 3.5 0 6Z"
			fill="var(--color-miga-ovillo)"
		/>
	</g>
</svg>

<style>
	[stroke] {
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.gata {
		flex: 0 0 auto;
		width: var(--tamano-gata);
		height: var(--tamano-gata);
		overflow: visible;
	}

	.gata-entera,
	.cola-viva,
	.cola,
	.cuerpo,
	.pata-izquierda,
	.pata-derecha,
	.cabeza,
	.orejas,
	.oreja-izquierda,
	.oreja-derecha,
	.ojos,
	.ojo-izquierdo,
	.ojo-derecho,
	.pupilas,
	.pupila-izquierda,
	.pupila-derecha,
	.parpado-izquierdo,
	.parpado-derecho,
	.ojos-felices,
	.mejillas,
	.boca-abierta,
	.lengua,
	.bigotes,
	.brazo,
	.galleta,
	.miguitas,
	.mariposa,
	.zetas,
	.zeta-uno,
	.zeta-dos,
	.zeta-tres,
	.cara-recorte,
	.cara,
	.cuerpo-recorte,
	.panza,
	.lomo,
	.cascabel,
	.cola-delante,
	.cola-enroscada,
	.accesorio {
		transform-box: view-box;
	}

	.corazon,
	.parpados,
	.ojos-felices,
	.boca-abierta,
	.lengua,
	.brazo,
	.galleta,
	.miguitas,
	.mariposa,
	.zetas {
		opacity: 0;
	}

	.adormilada .cabeza {
		translate: 0 3px;
		rotate: 3deg;
	}

	.adormilada .ojos {
		scale: 1 0.55;
	}

	.acostada .cuerpo {
		scale: 1.28 0.62;
	}

	.acostada .cabeza {
		translate: 0 24px;
		rotate: 6deg;
	}

	.acostada .pata-izquierda {
		translate: -3px 1px;
	}

	.acostada .pata-derecha {
		translate: 5px 1px;
	}

	.acostada .cola-viva {
		opacity: 0;
	}

	.acostada .cola-enroscada {
		opacity: 1;
	}

	.acostada .ojos {
		scale: 1 0.55;
	}

	.dormida .ojos {
		opacity: 0;
	}

	.dormida .parpados {
		opacity: 1;
	}

	.acostada .zetas {
		translate: 4px 20px;
	}
</style>
