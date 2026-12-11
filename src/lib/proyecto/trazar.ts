// Seleccionar y Trazar (F4): se eligen puntos existentes y Trazar une esos puntos en una línea
// abierta o en un polígono cerrado. No se dibuja a mano punto a punto.

import { medir, type Punto } from '#lib/core/geometria';
import type { Caja, Dibujo } from './dibujo';

/** Nombre del punto más cercano a (este, norte) dentro del radio, o null. */
export function puntoCercano(d: Dibujo, este: number, norte: number, radioM: number) {
	let mejor: string | null = null;
	let distancia = radioM;
	for (const p of d.puntos) {
		const dist = Math.hypot(p.este - este, p.norte - norte);
		if (dist <= distancia) {
			distancia = dist;
			mejor = p.nombre;
		}
	}
	return mejor;
}

/** Agrega el punto al final de la selección (orden de los toques) o lo quita si ya estaba. */
export function alternar(seleccion: readonly string[], nombre: string): string[] {
	return seleccion.includes(nombre)
		? seleccion.filter((n) => n !== nombre)
		: [...seleccion, nombre];
}

/** Puntos dentro del recuadro; las esquinas pueden venir en cualquier orden. */
export function puntosEnRecuadro(d: Dibujo, c: Caja): string[] {
	const [e1, e2] = [Math.min(c.minE, c.maxE), Math.max(c.minE, c.maxE)];
	const [n1, n2] = [Math.min(c.minN, c.maxN), Math.max(c.minN, c.maxN)];
	return d.puntos
		.filter((p) => p.este >= e1 && p.este <= e2 && p.norte >= n1 && p.norte <= n2)
		.map((p) => p.nombre);
}

/**
 * (propuesta) Orden sugerido para un recuadro: alrededor del centro, en sentido horario,
 * empezando por el primer punto de la lista. Sirve para polígonos sin entrantes profundas.
 */
export function ordenPerimetral(d: Dibujo, nombres: readonly string[]): string[] {
	const puntos = buscar(d, nombres);
	if (puntos.length < 3) return [...nombres];
	const ce = puntos.reduce((s, p) => s + p.este, 0) / puntos.length;
	const cn = puntos.reduce((s, p) => s + p.norte, 0) / puntos.length;
	const angulo = (p: Punto) => Math.atan2(p.este - ce, p.norte - cn);
	const orden = [...puntos].sort((a, b) => angulo(a) - angulo(b)).map((p) => p.nombre);
	const inicio = orden.indexOf(nombres[0]);
	return [...orden.slice(inicio), ...orden.slice(0, inicio)];
}

function buscar(d: Dibujo, nombres: readonly string[]): Punto[] {
	return nombres.map((nombre) => {
		const punto = d.puntos.find((p) => p.nombre === nombre);
		if (!punto) throw new Error(`No existe el punto ${nombre}`);
		return punto;
	});
}

/** Agrega un recorrido con los puntos en ese orden. Lanza un error claro si no es válido. */
export function trazar(d: Dibujo, nombres: readonly string[], cerrado: boolean): Dibujo {
	if (new Set(nombres).size !== nombres.length) throw new Error('Hay puntos repetidos');
	const minimo = cerrado ? 3 : 2;
	if (nombres.length < minimo) {
		throw new Error(
			cerrado
				? 'Para un polígono elige al menos tres puntos'
				: 'Para una línea elige al menos dos puntos'
		);
	}
	const vertices = buscar(d, nombres);
	const medicion = cerrado ? medir(vertices) : null;
	const tipo = cerrado ? 'Parcela' : 'Línea';
	const cuantos = d.recorridos.filter((r) => r.cerrado === cerrado).length;
	return {
		...d,
		recorridos: [
			...d.recorridos,
			{
				nombre: `${tipo} ${cuantos + 1}`,
				vertices,
				cerrado,
				tieneArcos: false,
				medicion
			}
		]
	};
}
