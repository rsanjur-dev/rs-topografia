// Cambios al dibujo hechos a mano (F3 Puntos) y el historial para deshacer y rehacer.
// El dibujo se trata como inmutable: cada cambio devuelve uno nuevo.

import type { Punto } from '#lib/core/geometria';
import type { Dibujo } from './dibujo';

export function dibujoVacio(): Dibujo {
	return { puntos: [], recorridos: [] };
}

/** El número que sigue al mayor nombre numérico, como hace Sight al tomar puntos. */
export function siguienteNombre(d: Dibujo): string {
	let mayor = 0;
	for (const { nombre } of d.puntos) {
		if (/^\d+$/.test(nombre)) mayor = Math.max(mayor, Number(nombre));
	}
	return String(mayor + 1);
}

export function agregarPunto(d: Dibujo, punto: Punto): Dibujo {
	const nombre = punto.nombre.trim();
	if (!nombre) throw new Error('El punto necesita un nombre');
	if (d.puntos.some((p) => p.nombre === nombre)) throw new Error(`Ya existe un punto ${nombre}`);
	if (!Number.isFinite(punto.este) || !Number.isFinite(punto.norte)) {
		throw new Error('Este y Norte deben ser números');
	}
	if (punto.cota !== undefined && !Number.isFinite(punto.cota)) {
		throw new Error('La cota debe ser un número');
	}
	const nuevo: Punto = { nombre, este: punto.este, norte: punto.norte };
	if (punto.cota !== undefined) nuevo.cota = punto.cota;
	const descripcion = punto.descripcion?.trim();
	if (descripcion) nuevo.descripcion = descripcion;
	return { ...d, puntos: [...d.puntos, nuevo] };
}

/** Pila de estados para Deshacer y Rehacer, con un límite de pasos guardados. */
export class Historial<T> {
	#pasos: T[];
	#indice = 0;

	constructor(
		inicial: T,
		private readonly limite = 100
	) {
		this.#pasos = [inicial];
	}

	get actual(): T {
		return this.#pasos[this.#indice];
	}

	get puedeDeshacer() {
		return this.#indice > 0;
	}

	get puedeRehacer() {
		return this.#indice < this.#pasos.length - 1;
	}

	hacer(estado: T): T {
		this.#pasos = this.#pasos.slice(0, this.#indice + 1);
		this.#pasos.push(estado);
		if (this.#pasos.length > this.limite) this.#pasos.shift();
		this.#indice = this.#pasos.length - 1;
		return estado;
	}

	deshacer(): T {
		if (this.puedeDeshacer) this.#indice--;
		return this.actual;
	}

	rehacer(): T {
		if (this.puedeRehacer) this.#indice++;
		return this.actual;
	}

	reiniciar(estado: T): T {
		this.#pasos = [estado];
		this.#indice = 0;
		return estado;
	}
}
