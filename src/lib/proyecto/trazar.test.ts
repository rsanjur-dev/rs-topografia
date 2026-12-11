import { describe, expect, it } from 'vitest';
import type { Dibujo } from './dibujo';
import { alternar, ordenPerimetral, puntoCercano, puntosEnRecuadro, trazar } from './trazar';

const p = (nombre: string, este: number, norte: number) => ({ nombre, este, norte });
const dibujo: Dibujo = {
	puntos: [p('1', 0, 0), p('2', 40, 0), p('3', 40, 30), p('4', 0, 30), p('5', 100, 100)],
	recorridos: []
};

describe('puntoCercano', () => {
	it('da el punto más cercano dentro del radio', () => {
		expect(puntoCercano(dibujo, 39, 1, 3)).toBe('2');
	});
	it('da null si ninguno está dentro del radio', () => {
		expect(puntoCercano(dibujo, 20, 15, 3)).toBeNull();
	});
});

describe('alternar', () => {
	it('agrega al final en el orden de los toques', () => {
		expect(alternar(['3', '1'], '2')).toEqual(['3', '1', '2']);
	});
	it('quita un punto ya elegido', () => {
		expect(alternar(['3', '1', '2'], '1')).toEqual(['3', '2']);
	});
});

describe('puntosEnRecuadro y ordenPerimetral', () => {
	it('elige los puntos dentro del recuadro, sin importar hacia dónde se arrastró', () => {
		const nombres = puntosEnRecuadro(dibujo, { minE: 50, maxE: -5, minN: 35, maxN: -5 });
		expect(nombres.sort()).toEqual(['1', '2', '3', '4']);
	});
	it('ordena alrededor del centro para que el polígono no se cruce', () => {
		const orden = ordenPerimetral(dibujo, ['1', '3', '2', '4']);
		expect(() => trazar(dibujo, orden, true)).not.toThrow();
		expect(orden[0]).toBe('1');
	});
});

describe('trazar', () => {
	it('un polígono cerrado queda como parcela medida', () => {
		const d = trazar(dibujo, ['1', '2', '3', '4'], true);
		const r = d.recorridos.at(-1)!;
		expect(r.nombre).toBe('Parcela 1');
		expect(r.cerrado).toBe(true);
		expect(r.medicion?.areaM2).toBeCloseTo(1200);
		expect(dibujo.recorridos).toHaveLength(0);
	});
	it('una línea abierta no tiene área', () => {
		const r = trazar(dibujo, ['1', '2', '5'], false).recorridos[0];
		expect(r.nombre).toBe('Línea 1');
		expect(r.medicion).toBeNull();
		expect(r.vertices.map((v) => v.nombre)).toEqual(['1', '2', '5']);
	});
	it('numera las parcelas que ya existen', () => {
		const una = trazar(dibujo, ['1', '2', '3'], true);
		expect(trazar(una, ['1', '3', '4'], true).recorridos[1].nombre).toBe('Parcela 2');
	});
	it('rechaza con mensajes claros', () => {
		expect(() => trazar(dibujo, ['1'], false)).toThrow('al menos dos puntos');
		expect(() => trazar(dibujo, ['1', '2'], true)).toThrow('al menos tres puntos');
		expect(() => trazar(dibujo, ['1', '3', '2', '4'], true)).toThrow('se cruzan');
		expect(() => trazar(dibujo, ['1', '9'], false)).toThrow('9');
		const enLinea = { ...dibujo, puntos: [...dibujo.puntos, p('6', 80, 0)] };
		expect(() => trazar(enLinea, ['1', '2', '6'], true)).toThrow('área nula');
	});
});
