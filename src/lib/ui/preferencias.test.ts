import { describe, expect, it } from 'vitest';
import { guardarModo, leerModo } from './preferencias';

function almacen() {
	const datos = new Map<string, string>();
	return {
		getItem: (k: string) => datos.get(k) ?? null,
		setItem: (k: string, v: string) => void datos.set(k, v)
	};
}

describe('modo', () => {
	it('la primera vez es simple', () => {
		expect(leerModo(almacen())).toBe('simple');
		expect(leerModo(undefined)).toBe('simple');
	});

	it('recuerda el último modo elegido', () => {
		const a = almacen();
		guardarModo(a, 'avanzado');
		expect(leerModo(a)).toBe('avanzado');
		guardarModo(a, 'simple');
		expect(leerModo(a)).toBe('simple');
	});

	it('ignora valores desconocidos', () => {
		const a = almacen();
		a.setItem('rs-topografia:modo', 'raro');
		expect(leerModo(a)).toBe('simple');
	});
});
