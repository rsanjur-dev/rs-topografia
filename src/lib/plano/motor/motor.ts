import type { Punto } from '#lib/core/geometria';

/** Lo que el plano sabe dibujar, en coordenadas planas (Este, Norte) en metros. */
export type Dibujo = {
	puntos: Punto[];
	trazos: { vertices: Punto[]; cerrado: boolean }[];
};

/**
 * Adaptador del motor de dibujo (ADR 0001). La interfaz en Svelte solo habla
 * con esto, así que cambiar de motor no toca la interfaz.
 */
export interface MotorPlano {
	/** Reemplaza todo lo dibujado. */
	dibujar(dibujo: Dibujo): void;
	/** Ajusta la vista para que se vea todo el dibujo. */
	encuadrar(): void;
	/** Acerca o aleja con un factor (>1 acerca) alrededor del centro de la vista. */
	acercar(factor: number): void;
	destruir(): Promise<void>;
}

/** Caja que contiene todos los puntos del dibujo, o null si está vacío. */
export function cajaDe(dibujo: Dibujo) {
	const todos = [...dibujo.puntos, ...dibujo.trazos.flatMap((t) => t.vertices)];
	if (todos.length === 0) return null;
	let minE = Infinity;
	let minN = Infinity;
	let maxE = -Infinity;
	let maxN = -Infinity;
	for (const p of todos) {
		minE = Math.min(minE, p.este);
		maxE = Math.max(maxE, p.este);
		minN = Math.min(minN, p.norte);
		maxN = Math.max(maxN, p.norte);
	}
	return { minE, minN, maxE, maxN };
}

/**
 * Dibujo de prueba: una cuadrícula de `n` parcelas de 20 × 20 m con sus
 * vértices como puntos, para medir carga y fluidez del motor.
 */
export function dibujoDePrueba(n: number): Dibujo {
	const lado = Math.ceil(Math.sqrt(n));
	const puntos: Punto[] = [];
	const trazos: Dibujo['trazos'] = [];
	for (let i = 0; i < n; i++) {
		const e = 660000 + (i % lado) * 25;
		const nn = 990000 + Math.floor(i / lado) * 25;
		const v: Punto[] = [
			{ nombre: `${i}-1`, este: e, norte: nn },
			{ nombre: `${i}-2`, este: e + 20, norte: nn },
			{ nombre: `${i}-3`, este: e + 20, norte: nn + 20 },
			{ nombre: `${i}-4`, este: e, norte: nn + 20 }
		];
		puntos.push(...v);
		trazos.push({ vertices: v, cerrado: true });
	}
	return { puntos, trazos };
}
