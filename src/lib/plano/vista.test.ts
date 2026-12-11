import { describe, expect, it } from 'vitest';
import {
	aMundo,
	aPantalla,
	acercar,
	decimalesEtiqueta,
	desplazar,
	pasoCuadricula,
	type Vista
} from './vista';

const v: Vista = { centroEste: 1000, centroNorte: 2000, escala: 2 };

describe('vista del plano', () => {
	it('el centro del mundo cae en el centro de la pantalla y el Norte va hacia arriba', () => {
		expect(aPantalla(v, 400, 300, 1000, 2000)).toEqual({ x: 200, y: 150 });
		expect(aPantalla(v, 400, 300, 1000, 2010).y).toBe(130);
		expect(aPantalla(v, 400, 300, 1010, 2000).x).toBe(220);
	});

	it('pantalla y mundo son inversas', () => {
		const p = aPantalla(v, 400, 300, 1012.5, 1993);
		const m = aMundo(v, 400, 300, p.x, p.y);
		expect(m.este).toBeCloseTo(1012.5);
		expect(m.norte).toBeCloseTo(1993);
	});

	it('arrastrar a la derecha mueve el mundo con el dedo', () => {
		expect(desplazar(v, 20, 0).centroEste).toBe(990);
		expect(desplazar(v, 0, 20).centroNorte).toBe(2010);
	});

	it('el zoom mantiene fijo el punto bajo el dedo', () => {
		const antes = aMundo(v, 400, 300, 50, 60);
		const z = acercar(v, 400, 300, 50, 60, 3);
		expect(z.escala).toBe(6);
		const despues = aMundo(z, 400, 300, 50, 60);
		expect(despues.este).toBeCloseTo(antes.este);
		expect(despues.norte).toBeCloseTo(antes.norte);
	});

	it('la cuadrícula usa pasos de 1, 2 o 5', () => {
		expect(pasoCuadricula(1, 48)).toBe(50);
		expect(pasoCuadricula(10, 48)).toBe(5);
		expect(pasoCuadricula(100, 48)).toBe(0.5);
		expect(pasoCuadricula(0.01, 48)).toBe(5000);
	});

	it('los rótulos usan decimales según el paso, también en 0 y negativos', () => {
		expect(decimalesEtiqueta(50)).toBe(0);
		expect(decimalesEtiqueta(1)).toBe(0);
		expect(decimalesEtiqueta(0.5)).toBe(1);
		expect(decimalesEtiqueta(0.1)).toBe(1);
		expect(decimalesEtiqueta(0.02)).toBe(2);
		expect(decimalesEtiqueta(0.00001)).toBe(4);
		expect(decimalesEtiqueta(0)).toBe(0);
	});
});
