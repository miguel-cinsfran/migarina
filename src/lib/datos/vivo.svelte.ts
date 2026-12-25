import { liveQuery, type Subscription } from 'dexie';

type Estado<T> = { valor: T | undefined; error: unknown };

type Guarda<T> = {
	estado: Estado<T>;
	usos: number;
	suscripcion: Subscription | null;
};

const guardas: Record<string, Guarda<unknown>> = {};

export function enVivo<T>(
	clave: string,
	consulta: () => T | Promise<T>
): { valor: T | undefined; error: unknown } {
	let guarda = guardas[clave] as Guarda<T> | undefined;
	if (!guarda) {
		const estado = $state<Estado<T>>({ valor: undefined, error: null });
		guarda = { estado, usos: 0, suscripcion: null };
		guardas[clave] = guarda as Guarda<unknown>;
	}
	const actual = guarda;

	$effect(() => {
		actual.usos += 1;
		if (!actual.suscripcion) {
			actual.suscripcion = liveQuery(consulta).subscribe({
				next: (valor) => {
					actual.estado.valor = valor;
					actual.estado.error = null;
				},
				error: (error: unknown) => {
					actual.estado.error = error;
				}
			});
		}
		return () => {
			actual.usos -= 1;
			if (actual.usos === 0 && actual.suscripcion) {
				actual.suscripcion.unsubscribe();
				actual.suscripcion = null;
			}
		};
	});

	return {
		get valor() {
			return actual.estado.valor;
		},
		get error() {
			return actual.estado.error;
		}
	};
}
