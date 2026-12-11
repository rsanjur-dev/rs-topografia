import { describe, expect, it } from 'vitest';
import { cajaDe, dibujoDePrueba } from './motor';

describe('dibujoDePrueba', () => {
	it('crea n parcelas cerradas de 4 vértices', () => {
		const d = dibujoDePrueba(10);
		expect(d.trazos).toHaveLength(10);
		expect(d.puntos).toHaveLength(40);
		expect(d.trazos.every((t) => t.cerrado && t.vertices.length === 4)).toBe(true);
	});
});

describe('cajaDe', () => {
	it('es null sin dibujo', () => {
		expect(cajaDe({ puntos: [], trazos: [] })).toBeNull();
	});
	it('envuelve puntos y vértices', () => {
		const caja = cajaDe(dibujoDePrueba(4));
		expect(caja).toEqual({ minE: 660000, minN: 990000, maxE: 660045, maxN: 990045 });
	});
});
