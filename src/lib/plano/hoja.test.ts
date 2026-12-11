import { describe, expect, it } from 'vitest';
import type { Dibujo } from '#lib/proyecto/dibujo';
import { trazar } from '#lib/proyecto/trazar';
import { elegirEscala, HOJAS, planoSvg } from './hoja';

const p = (nombre: string, este: number, norte: number) => ({ nombre, este, norte });
const base: Dibujo = {
	puntos: [p('1', 0, 0), p('2', 40, 0), p('3', 40, 30), p('4', 0, 30)],
	recorridos: []
};
const conParcela = trazar(base, ['1', '2', '3', '4'], true);

describe('elegirEscala', () => {
	it('elige la escala usual más grande en la que cabe el dibujo', () => {
		// 40 m en 150 mm: a 1:250 son 160 mm (no cabe); a 1:300, 133 mm.
		expect(elegirEscala(40, 30, 150, 150)).toBe(300);
		expect(elegirEscala(40, 30, 120, 120)).toBe(400);
	});
	it('sirve para un terreno grande', () => {
		expect(elegirEscala(2000, 1000, 180, 150)).toBe(12500);
	});
});

describe('planoSvg', () => {
	it('mide en milímetros la hoja elegida, apaisada', () => {
		const { svg } = planoSvg(conParcela, { hoja: 'carta', nombre: 'Lote', fecha: '2026-12-11' });
		expect(svg).toContain(`width="${HOJAS.carta.altoMm}mm"`);
		expect(svg).toContain(`height="${HOJAS.carta.anchoMm}mm"`);
	});
	it('separa escala y hoja en el cajetín, porque el SVG junta los espacios', () => {
		const { svg, escala } = planoSvg(conParcela, { hoja: 'carta', nombre: 'L', fecha: 'hoy' });
		expect(svg).toContain(`Escala 1:${escala} · Hoja Carta`);
	});
	it('trae cajetín, área y cuadro de rumbos de la parcela', () => {
		const { svg, escala } = planoSvg(conParcela, {
			hoja: 'a4',
			nombre: 'Lote <1>',
			fecha: '2026-12-11'
		});
		expect(svg).toContain('Lote &lt;1&gt;');
		expect(svg).toContain(`1:${escala}`);
		expect(svg).toContain('1,200.00 m²');
		expect(svg).toContain('0 HAS + 1,200.00 m²');
		expect(svg).toContain('N 90°00\'00" E');
		expect(svg).toContain('40.00');
		expect(svg).toContain('2026-12-11');
	});
	it('sin parcelas dibuja los puntos y dice que no hay área', () => {
		const { svg } = planoSvg(base, { hoja: 'a3', nombre: 'P', fecha: 'hoy' });
		expect(svg).toContain('>4<');
		expect(svg).toContain('Sin parcela');
	});
	it('rechaza un plano vacío', () => {
		expect(() =>
			planoSvg({ puntos: [], recorridos: [] }, { hoja: 'a4', nombre: 'P', fecha: 'hoy' })
		).toThrow('no tiene puntos');
	});
});
