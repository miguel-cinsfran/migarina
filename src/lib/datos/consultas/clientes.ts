import { paisDeMoneda, type CodigoPais } from '$lib/dominio/telefonos';
import { db as basePredeterminada, type Ajustes, type BaseDeDatos, type Cliente } from '../db';
import { idNuevo, verificarNombre } from './comun';

export type DatosDeCliente = { nombre: string; telefono: string; pais?: CodigoPais };

export function paisDeNegocio(ajustes: Pick<Ajustes, 'moneda' | 'negocio'>): CodigoPais {
	return ajustes.negocio?.pais ?? paisDeMoneda(ajustes.moneda.codigo);
}

export function paisDeCliente(
	cliente: Pick<Cliente, 'pais'>,
	ajustes: Pick<Ajustes, 'moneda' | 'negocio'>
): CodigoPais {
	return ajustes.negocio?.otrosPaises && cliente.pais ? cliente.pais : paisDeNegocio(ajustes);
}

export async function crearCliente(
	base: BaseDeDatos = basePredeterminada,
	datos: DatosDeCliente
): Promise<string> {
	if (datos.nombre.trim() === '') throw new Error('El cliente necesita un nombre');
	const id = idNuevo();
	await base.transaction('rw', base.clientes, async () => {
		await verificarNombre(base.clientes, datos.nombre);
		await base.clientes.add({
			id,
			nombre: datos.nombre,
			telefono: datos.telefono,
			...(datos.pais ? { pais: datos.pais } : {}),
			creadoEn: Date.now()
		});
	});
	return id;
}

export async function listarClientes(base: BaseDeDatos = basePredeterminada) {
	const clientes = await base.clientes.toArray();
	return clientes.sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export async function actualizarCliente(
	base: BaseDeDatos = basePredeterminada,
	id: string,
	datos: DatosDeCliente
): Promise<void> {
	const cliente = await base.clientes.get(id);
	if (!cliente) throw new Error(`No existe el cliente ${id}`);
	if (datos.nombre.trim() === '') throw new Error('El cliente necesita un nombre');
	await base.transaction('rw', base.clientes, async () => {
		if (datos.nombre !== cliente.nombre) await verificarNombre(base.clientes, datos.nombre, id);
		await base.clientes.put({
			...cliente,
			nombre: datos.nombre,
			telefono: datos.telefono,
			...(datos.pais ? { pais: datos.pais } : {})
		});
	});
}

export async function eliminarCliente(
	base: BaseDeDatos = basePredeterminada,
	id: string
): Promise<void> {
	const cliente = await base.clientes.get(id);
	if (!cliente) throw new Error(`No existe el cliente ${id}`);
	const cantidad = await base.pedidos.where('clienteId').equals(id).count();
	if (cantidad > 0) {
		throw new Error(
			`No se puede eliminar ${cliente.nombre} porque lo usan ${cantidad} pedidos. Cambia esos pedidos a otro cliente primero.`
		);
	}
	await base.clientes.delete(id);
}
