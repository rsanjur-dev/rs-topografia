export type Modo = 'simple' | 'avanzado';

const CLAVE_MODO = 'rs-topografia:modo';

/** La primera vez siempre es el modo simple; después se recuerda el último elegido. */
export function leerModo(almacen: Pick<Storage, 'getItem'> | undefined): Modo {
	const valor = almacen?.getItem(CLAVE_MODO);
	return valor === 'avanzado' ? 'avanzado' : 'simple';
}

export function guardarModo(almacen: Pick<Storage, 'setItem'> | undefined, modo: Modo) {
	almacen?.setItem(CLAVE_MODO, modo);
}
