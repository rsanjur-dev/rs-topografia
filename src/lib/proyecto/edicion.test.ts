import { describe, expect, it } from 'vitest';
import { agregarPunto, dibujoVacio, Historial, siguienteNombre } from './edicion';

const p = (nombre: string, este = 0, norte = 0) => ({ nombre, este, norte });

describe('siguienteNombre', () => {
	it('empieza en 1 con un dibujo vacío', () => {
		expect(siguienteNombre(dibujoVacio())).toBe('1');
	});

	it('sigue al mayor nombre numérico', () => {
		const d = { puntos: [p('3'), p('A'), p('12'), p('7')], recorridos: [] };
		expect(siguienteNombre(d)).toBe('13');
	});

	it('ignora nombres con letras', () => {
		const d = { puntos: [p('P1'), p('BM')], recorridos: [] };
		expect(siguienteNombre(d)).toBe('1');
	});
});

describe('agregarPunto', () => {
	it('devuelve un dibujo nuevo con el punto al final, sin tocar el original', () => {
		const d = { puntos: [p('1')], recorridos: [] };
		const nuevo = agregarPunto(d, { nombre: '2', este: 5, norte: 6, cota: 10 });
		expect(nuevo.puntos.map((q) => q.nombre)).toEqual(['1', '2']);
		expect(nuevo.puntos[1]).toEqual({ nombre: '2', este: 5, norte: 6, cota: 10 });
		expect(d.puntos).toHaveLength(1);
	});

	it('limpia espacios del nombre', () => {
		expect(agregarPunto(dibujoVacio(), p('  9 ')).puntos[0].nombre).toBe('9');
	});

	it('rechaza un nombre vacío o repetido', () => {
		expect(() => agregarPunto(dibujoVacio(), p(' '))).toThrow('El punto necesita un nombre');
		expect(() => agregarPunto({ puntos: [p('1')], recorridos: [] }, p('1'))).toThrow(
			'Ya existe un punto 1'
		);
	});

	it('guarda la descripción sin espacios de sobra y omite la vacía', () => {
		const d = agregarPunto(dibujoVacio(), { ...p('1'), descripcion: '  poste de luz ' });
		expect(d.puntos[0].descripcion).toBe('poste de luz');
		expect(
			agregarPunto(dibujoVacio(), { ...p('1'), descripcion: '  ' }).puntos[0]
		).not.toHaveProperty('descripcion');
	});

	it('rechaza coordenadas o cota que no son números', () => {
		expect(() => agregarPunto(dibujoVacio(), p('1', NaN, 0))).toThrow('Este y Norte');
		expect(() => agregarPunto(dibujoVacio(), { ...p('1'), cota: Infinity })).toThrow('cota');
	});
});

describe('Historial', () => {
	it('deshace y rehace en orden', () => {
		const h = new Historial('a');
		h.hacer('b');
		h.hacer('c');
		expect(h.actual).toBe('c');
		expect(h.deshacer()).toBe('b');
		expect(h.deshacer()).toBe('a');
		expect(h.puedeDeshacer).toBe(false);
		expect(h.rehacer()).toBe('b');
		expect(h.puedeRehacer).toBe(true);
	});

	it('hacer algo nuevo descarta lo que se podía rehacer', () => {
		const h = new Historial(1);
		h.hacer(2);
		h.deshacer();
		h.hacer(3);
		expect(h.puedeRehacer).toBe(false);
		expect(h.deshacer()).toBe(1);
	});

	it('guarda como máximo el límite de pasos', () => {
		const h = new Historial(0, 3);
		for (let i = 1; i <= 5; i++) h.hacer(i);
		h.deshacer();
		h.deshacer();
		expect(h.actual).toBe(3);
		expect(h.puedeDeshacer).toBe(false);
	});

	it('reiniciar deja un solo estado', () => {
		const h = new Historial('a');
		h.hacer('b');
		h.reiniciar('z');
		expect(h.actual).toBe('z');
		expect(h.puedeDeshacer || h.puedeRehacer).toBe(false);
	});
});
