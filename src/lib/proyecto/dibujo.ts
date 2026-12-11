// El dibujo que muestra el plano: puntos y recorridos leídos de un informe (por ahora, de Sight).

import {
	areaAnati,
	ladosParcela,
	type FormatoRumbo,
	type Medicion,
	type Punto,
	type Segmento
} from '#lib/core/geometria';
import { estaCerrado, medicionDe, verticesDe, type InformeSight } from '#lib/sight/sight';
import type { Vista } from '#lib/plano/vista';

export type RecorridoDibujo = {
	nombre: string;
	/** Vértices sin repetir el primero al final. */
	vertices: Punto[];
	cerrado: boolean;
	tieneArcos: boolean;
	areaDeclaradaM2?: number;
	/** Medición si es una parcela cerrada válida; null si no. */
	medicion: Medicion | null;
};

export type Dibujo = { puntos: Punto[]; recorridos: RecorridoDibujo[] };
export type Caja = { minE: number; maxE: number; minN: number; maxN: number };

export function dibujoDesdeInforme(informe: InformeSight): Dibujo {
	const porNombre = new Map<string, Punto>();
	for (const { punto, descripcion } of informe.puntos) {
		// Propuesta: una descripción de solo guiones es la marca de «sin descripción» de Sight.
		const texto = descripcion.trim();
		porNombre.set(
			punto.nombre,
			texto && !/^-+$/.test(texto) ? { ...punto, descripcion: texto } : punto
		);
	}
	return {
		puntos: [...porNombre.values()],
		recorridos: informe.recorridos.map((r) => ({
			nombre: r.nombre,
			vertices: verticesDe(r),
			cerrado: estaCerrado(r),
			tieneArcos: r.tieneArcos,
			areaDeclaradaM2: r.areaDeclaradaM2,
			medicion: medicionDe(r)
		}))
	};
}

export function cajaDibujo(d: Dibujo): Caja | null {
	const todos = [...d.puntos, ...d.recorridos.flatMap((r) => r.vertices)];
	if (!todos.length) return null;
	const es = todos.map((p) => p.este);
	const ns = todos.map((p) => p.norte);
	return {
		minE: Math.min(...es),
		maxE: Math.max(...es),
		minN: Math.min(...ns),
		maxN: Math.max(...ns)
	};
}

/** Vista que centra la caja y la hace caber en la pantalla con un margen. */
// Propuesta: un punto solo o un dibujo muy chico se ve con al menos 50 m alrededor.
const MINIMO_M = 50;

export function vistaParaCaja(c: Caja, ancho: number, alto: number, margen = 0.85): Vista {
	const anchoM = Math.max(c.maxE - c.minE, MINIMO_M);
	const altoM = Math.max(c.maxN - c.minN, MINIMO_M);
	return {
		centroEste: (c.minE + c.maxE) / 2,
		centroNorte: (c.minN + c.maxN) / 2,
		escala: Math.min(ancho / anchoM, alto / altoM) * margen
	};
}

function dentro(p: { este: number; norte: number }, poligono: readonly Punto[]) {
	let adentro = false;
	for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
		const a = poligono[i];
		const b = poligono[j];
		if (
			a.norte > p.norte !== b.norte > p.norte &&
			p.este < ((b.este - a.este) * (p.norte - a.norte)) / (b.norte - a.norte) + a.este
		)
			adentro = !adentro;
	}
	return adentro;
}

/** Índice de la parcela medible más pequeña que contiene el punto, o -1. */
export function parcelaEn(d: Dibujo, este: number, norte: number): number {
	let mejor = -1;
	let menor = Infinity;
	d.recorridos.forEach((r, i) => {
		if (r.medicion && r.medicion.areaM2 < menor && dentro({ este, norte }, r.vertices)) {
			mejor = i;
			menor = r.medicion.areaM2;
		}
	});
	return mejor;
}

export type ResumenParcela = {
	nombre: string;
	areaM2: number;
	areaHa: number;
	anati: string;
	perimetroM: number;
	areaDeclaradaM2?: number;
	/** Calculada menos declarada, en m². */
	diferenciaM2?: number;
	lados: Segmento[];
};

export function resumenParcela(
	r: RecorridoDibujo,
	formato: FormatoRumbo = 'gms'
): ResumenParcela | null {
	if (!r.medicion) return null;
	const m = r.medicion;
	return {
		nombre: r.nombre,
		areaM2: m.areaM2,
		areaHa: m.areaHa,
		anati: areaAnati(m.areaM2),
		perimetroM: m.perimetroM,
		areaDeclaradaM2: r.areaDeclaradaM2,
		diferenciaM2: r.areaDeclaradaM2 === undefined ? undefined : m.areaM2 - r.areaDeclaradaM2,
		lados: ladosParcela(r.vertices, { formato })
	};
}
