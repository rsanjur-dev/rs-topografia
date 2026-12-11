// Transformación entre el mundo (metros, Norte hacia arriba) y la pantalla (píxeles, y hacia abajo).

export type Vista = {
	/** Este del centro de la pantalla, en metros. */
	centroEste: number;
	/** Norte del centro de la pantalla, en metros. */
	centroNorte: number;
	/** Píxeles por metro. */
	escala: number;
};

export const ESCALA_MIN = 1e-4;
export const ESCALA_MAX = 1e4;

export function aPantalla(v: Vista, ancho: number, alto: number, este: number, norte: number) {
	return {
		x: ancho / 2 + (este - v.centroEste) * v.escala,
		y: alto / 2 - (norte - v.centroNorte) * v.escala
	};
}

export function aMundo(v: Vista, ancho: number, alto: number, x: number, y: number) {
	return {
		este: v.centroEste + (x - ancho / 2) / v.escala,
		norte: v.centroNorte - (y - alto / 2) / v.escala
	};
}

/** Desplaza la vista según un arrastre en píxeles. */
export function desplazar(v: Vista, dx: number, dy: number): Vista {
	return {
		...v,
		centroEste: v.centroEste - dx / v.escala,
		centroNorte: v.centroNorte + dy / v.escala
	};
}

/** Acerca o aleja manteniendo fijo el punto de pantalla (x, y). */
export function acercar(
	v: Vista,
	ancho: number,
	alto: number,
	x: number,
	y: number,
	factor: number
): Vista {
	const escala = Math.min(ESCALA_MAX, Math.max(ESCALA_MIN, v.escala * factor));
	const fijo = aMundo(v, ancho, alto, x, y);
	return {
		escala,
		centroEste: fijo.este - (x - ancho / 2) / escala,
		centroNorte: fijo.norte + (y - alto / 2) / escala
	};
}

/** Separación de cuadrícula «bonita» (1, 2 o 5 × 10ⁿ m) para que las líneas queden a ~minPx. */
export function pasoCuadricula(escala: number, minPx = 48): number {
	const crudo = minPx / escala;
	const potencia = 10 ** Math.floor(Math.log10(crudo));
	for (const m of [1, 2, 5, 10]) {
		if (m * potencia >= crudo) return m * potencia;
	}
	return 10 * potencia;
}

/** Decimales para rotular la cuadrícula según su paso (no según el valor, que puede ser 0 o negativo). */
export function decimalesEtiqueta(paso: number): number {
	if (!(paso > 0) || paso >= 1) return 0;
	return Math.min(4, Math.ceil(-Math.log10(paso) - 1e-9));
}
