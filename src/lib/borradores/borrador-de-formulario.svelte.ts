import { tick } from 'svelte';
import { sonido } from '$lib/sonido/sonido';
import { borrarBorrador, guardarBorrador, leerBorrador, type CamposDeBorrador } from './borrador';

function iguales(campos: CamposDeBorrador, enBlanco: CamposDeBorrador | null): boolean {
	if (enBlanco === null) return false;
	const claves = Object.keys(campos);
	return (
		claves.length === Object.keys(enBlanco).length &&
		claves.every((clave) => enBlanco[clave] === campos[clave])
	);
}

export class BorradorDeFormulario {
	recuperado = $state(false);

	private readonly nombre: () => string | undefined;
	private readonly leer: () => CamposDeBorrador;
	private readonly escribir: (campos: CamposDeBorrador) => void;
	private readonly permiteRecuperar: (campos: CamposDeBorrador) => boolean;
	private enBlanco: CamposDeBorrador | null = null;
	private ignorarGuardado = false;
	private listoParaGuardar = false;
	private iniciado = false;

	constructor({
		nombre,
		leer,
		escribir,
		permiteRecuperar = () => true
	}: {
		nombre?: () => string | undefined;
		leer: () => CamposDeBorrador;
		escribir: (campos: CamposDeBorrador) => void;
		permiteRecuperar?: (campos: CamposDeBorrador) => boolean;
	}) {
		this.nombre = nombre ?? (() => undefined);
		this.leer = leer;
		this.escribir = escribir;
		this.permiteRecuperar = permiteRecuperar;
		$effect(() => {
			const campos = this.leer();
			if (!this.listoParaGuardar) {
				this.listoParaGuardar = true;
				return;
			}
			const nombre = this.nombre();
			if (!this.iniciado || !nombre) return;
			if (this.ignorarGuardado) return;
			if (iguales(campos, this.enBlanco)) borrarBorrador(nombre);
			else guardarBorrador(nombre, campos);
		});
	}

	iniciar(): void {
		if (this.iniciado) return;
		this.iniciado = true;
		this.enBlanco = this.leer();
		const nombre = this.nombre();
		if (!nombre) return;
		const guardado = leerBorrador(nombre);
		if (!guardado || !this.permiteRecuperar(guardado.campos)) return;
		this.escribir(guardado.campos);
		this.recuperado = true;
	}

	async alGuardar(): Promise<void> {
		this.recuperado = false;
		const nombre = this.nombre();
		if (!nombre) return;
		borrarBorrador(nombre);
		this.ignorarGuardado = true;
		await tick();
		this.ignorarGuardado = false;
	}

	async empezarDeCero(enfocar: () => void): Promise<void> {
		const nombre = this.nombre();
		if (nombre) borrarBorrador(nombre);
		if (this.enBlanco) this.escribir({ ...this.enBlanco });
		this.recuperado = false;
		sonido.reproducir('nuevo');
		await tick();
		enfocar();
	}
}
