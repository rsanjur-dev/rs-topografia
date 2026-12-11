// Mismas pruebas que tests/test_geometry.py y tests/test_survey_math.py de freecad-topografia.
import { describe, expect, it } from 'vitest';
import {
	angulosInteriores,
	areaAnati,
	azimut,
	formatoGms,
	ladosParcela,
	medir,
	rumbo,
	segmento,
	type Punto
} from './geometria';

const p = (nombre: string, este: number, norte: number, cota = 0): Punto => ({
	nombre,
	este,
	norte,
	cota
});

describe('medir parcela', () => {
	const rect = [
		p('P1', 500000, 900000),
		p('P2', 500010, 900000),
		p('P3', 500010, 900005),
		p('P4', 500000, 900005)
	];

	it('rectángulo de 50 m² y 30 m', () => {
		const m = medir(rect);
		expect(m.areaM2).toBeCloseTo(50);
		expect(m.areaHa).toBeCloseTo(0.005);
		expect(m.perimetroM).toBeCloseTo(30);
		expect(m.ladosM).toEqual([10, 5, 10, 5]);
	});

	it('da lo mismo en sentido inverso', () => {
		expect(medir([...rect].reverse()).areaM2).toBeCloseTo(50);
	});

	it('rechaza lados que se cruzan', () => {
		expect(() => medir([p('A', 0, 0), p('B', 10, 10), p('C', 0, 10), p('D', 10, 0)])).toThrow(
			/cruzan/
		);
	});

	it('detecta cruces pequeños sin importar la escala', () => {
		const puntos = [
			p('A', 0, 0),
			p('B', -0.001, 0.002),
			p('C', 0.002, 0.0003),
			p('D', -0.002, 0.0004),
			p('E', 0.001, 0.002)
		];
		expect(() => medir(puntos)).toThrow(/cruzan/);
	});

	it('acepta polígonos simples pequeños', () => {
		const puntos = [p('A', 0, 0), p('B', 0.002, 0), p('C', 0.002, 0.001), p('D', 0, 0.001)];
		expect(medir(puntos).areaM2).toBeCloseTo(0.000002, 12);
	});

	it('rechaza puntos duplicados', () => {
		expect(() => medir([p('A', 0, 0), p('B', 10, 0), p('C', 10, 0), p('D', 0, 10)])).toThrow(
			/duplicadas/
		);
	});

	it('pide al menos tres puntos', () => {
		expect(() => medir([p('A', 0, 0), p('B', 1, 1)])).toThrow(/tres puntos/);
	});

	it('rechaza área nula', () => {
		expect(() => medir([p('A', 0, 0), p('B', 1, 1), p('C', 2, 2)])).toThrow();
	});
});

describe('azimut y rumbo', () => {
	const o = p('O', 100, 100);

	it('azimut de los cuatro puntos cardinales', () => {
		expect(azimut(o, p('N', 100, 110))).toBeCloseTo(0);
		expect(azimut(o, p('E', 110, 100))).toBeCloseTo(90);
		expect(azimut(o, p('S', 100, 90))).toBeCloseTo(180);
		expect(azimut(o, p('W', 90, 100))).toBeCloseTo(270);
	});

	it('rechaza puntos que coinciden', () => {
		expect(() => azimut(p('A', 1, 1), p('B', 1, 1))).toThrow(/coinciden/);
	});

	it('rumbo en grados decimales como el complemento', () => {
		expect(rumbo(p('A', 0, 0), p('B', 3, 4), { formato: 'decimal' })).toBe('N 36.87° E');
		expect(rumbo(p('A', 0, 0), p('B', 3, -4), { formato: 'decimal' })).toBe('S 36.87° E');
		expect(rumbo(p('A', 0, 0), p('B', -3, -4), { formato: 'decimal' })).toBe('S 36.87° W');
		expect(rumbo(p('A', 0, 0), p('B', -3, 4), { formato: 'decimal' })).toBe('N 36.87° W');
	});

	it('rumbo en G°M\'S" por defecto', () => {
		expect(rumbo(p('A', 0, 0), p('B', 3, 4))).toBe('N 36°52\'12" E');
		expect(rumbo(p('A', 0, 0), p('B', 10, 0))).toBe('N 90°00\'00" E');
		expect(rumbo(p('A', 0, 0), p('B', 0, -10))).toBe('S 00°00\'00" E');
	});
});

describe('formato G°M\'S"', () => {
	it('lleva el redondeo de segundos a minutos y grados', () => {
		expect(formatoGms(36.8698976458)).toBe('36°52\'12"');
		expect(formatoGms(10.99999)).toBe('11°00\'00"');
		expect(formatoGms(45.5, 2)).toBe('45°30\'00.00"');
	});
});

describe('segmento', () => {
	it('distancia, pendiente y rumbo', () => {
		const s = segmento(p('A', 0, 0, 10), p('B', 3, 4, 15));
		expect(s.horizontalM).toBeCloseTo(5);
		expect(s.inclinadaM).toBeCloseTo(5 * Math.SQRT2);
		expect(s.desnivelM).toBeCloseTo(5);
		expect(s.pendientePct).toBeCloseTo(100);
		expect(s.azimutGrados).toBeCloseTo(36.8698976458);
		expect(s.rumbo.startsWith('N ')).toBe(true);
	});

	it('rechaza longitud cero', () => {
		expect(() => segmento(p('A', 1, 1), p('B', 1, 1, 5))).toThrow();
	});
});

describe('ángulos interiores', () => {
	it('rectángulo convexo y polígono cóncavo', () => {
		const rect = [p('A', 0, 0), p('B', 10, 0), p('C', 10, 5), p('D', 0, 5)];
		expect(ladosParcela(rect)).toHaveLength(4);
		expect(angulosInteriores(rect).map(Math.round)).toEqual([90, 90, 90, 90]);
		const concavo = [p('A', 0, 0), p('B', 5, 0), p('C', 2, 2), p('D', 0, 5)];
		const angulos = angulosInteriores(concavo);
		expect(angulos.reduce((a, b) => a + b, 0)).toBeCloseTo(360, 7);
		expect(angulos.some((a) => a > 180)).toBe(true);
	});
});

describe('área en formato ANATI', () => {
	it('hectáreas enteras más el resto en m²', () => {
		expect(areaAnati(12345.678)).toBe('1 HAS + 2,345.68 m²');
		expect(areaAnati(50)).toBe('0 HAS + 50.00 m²');
		expect(areaAnati(30000)).toBe('3 HAS + 0.00 m²');
	});

	it('si el resto redondea a 10 000 m² suma una hectárea', () => {
		expect(areaAnati(19999.999)).toBe('2 HAS + 0.00 m²');
	});
});
