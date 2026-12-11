// Límites aproximados de Panamá en UTM 17N, para saber si unas coordenadas parecen reales.
import type { Vista } from '#lib/plano/vista';

const ESTE_MIN = 150000;
const ESTE_MAX = 900000;
const NORTE_MIN = 780000;
const NORTE_MAX = 1060000;

/** ¿El punto (metros UTM 17N) cae dentro del recuadro de Panamá? */
export function enPanama(este: number, norte: number) {
	return este >= ESTE_MIN && este <= ESTE_MAX && norte >= NORTE_MIN && norte <= NORTE_MAX;
}

/** Vista inicial sobre la ciudad de Panamá (propuesta) cuando se enciende la vista satelital. */
export const VISTA_PANAMA: Vista = { centroEste: 660000, centroNorte: 990000, escala: 0.5 };
