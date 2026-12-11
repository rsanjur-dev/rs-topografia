// Autoguardado local de recuperación (F7) en IndexedDB: una sola copia del trabajo actual.

const BASE = 'rs-topografia';
const ALMACEN = 'recuperacion';
const CLAVE = 'actual';

export type Copia = { texto: string; nombre: string; sinGuardar: boolean; fecha: number };

function abrir(): Promise<IDBDatabase> {
	return new Promise((resolver, rechazar) => {
		const pedido = indexedDB.open(BASE, 1);
		pedido.onupgradeneeded = () => pedido.result.createObjectStore(ALMACEN);
		pedido.onsuccess = () => resolver(pedido.result);
		pedido.onerror = () => rechazar(pedido.error);
	});
}

async function operar<T>(modo: IDBTransactionMode, hacer: (a: IDBObjectStore) => IDBRequest<T>) {
	const db = await abrir();
	try {
		return await new Promise<T>((resolver, rechazar) => {
			const pedido = hacer(db.transaction(ALMACEN, modo).objectStore(ALMACEN));
			pedido.onsuccess = () => resolver(pedido.result);
			pedido.onerror = () => rechazar(pedido.error);
		});
	} finally {
		db.close();
	}
}

export const leerCopia = () =>
	operar<Copia | undefined>('readonly', (a) => a.get(CLAVE)).catch(() => undefined);

export const guardarCopia = (copia: Copia) =>
	operar('readwrite', (a) => a.put(copia, CLAVE)).catch(() => undefined);

export const borrarCopia = () => operar('readwrite', (a) => a.delete(CLAVE)).catch(() => undefined);
