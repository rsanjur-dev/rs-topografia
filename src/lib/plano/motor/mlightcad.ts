import type { Dibujo, MotorPlano } from './motor';
import { cajaDe } from './motor';

/**
 * Motor del plano con el núcleo de MLightCAD (MIT), sin su interfaz.
 * Se carga bajo demanda porque usa WebGL y el DOM.
 */
export async function crearMotorMlightcad(contenedor: HTMLElement): Promise<MotorPlano> {
	const visor = await import('@mlightcad/cad-simple-viewer');
	const datos = await import('@mlightcad/data-model');

	const gestor = visor.AcApDocManager.createInstance({
		container: contenedor,
		autoResize: true,
		simpleUi: false
	});
	if (!gestor) throw new Error('No se pudo iniciar el motor del plano');
	if (!(await gestor.newDocument())) throw new Error('No se pudo crear el dibujo');

	let caja: ReturnType<typeof cajaDe> = null;
	/** Lo que se ve ahora: centro y tamaño en metros. */
	let vista = { e: 0, n: 0, ancho: 100, alto: 100 };

	function mostrar() {
		gestor!.curView.zoomTo(
			new datos.AcGeBox2d(
				new datos.AcGePoint2d(vista.e - vista.ancho / 2, vista.n - vista.alto / 2),
				new datos.AcGePoint2d(vista.e + vista.ancho / 2, vista.n + vista.alto / 2)
			),
			1 // sin margen extra: el factor 0 de MLightCAD acerca al infinito y no se ve nada
		);
	}

	function encuadrar() {
		if (!caja) return;
		const margen = Math.max(caja.maxE - caja.minE, caja.maxN - caja.minN, 1) * 0.05;
		vista = {
			e: (caja.minE + caja.maxE) / 2,
			n: (caja.minN + caja.maxN) / 2,
			ancho: caja.maxE - caja.minE + 2 * margen,
			alto: caja.maxN - caja.minN + 2 * margen
		};
		mostrar();
	}

	return {
		dibujar(dibujo: Dibujo) {
			const db = gestor.curDocument.database;
			const espacio = db.tables.blockTable.modelSpace;
			const viejas = [...espacio.newIterator()];
			for (const e of viejas) e.erase();
			db.pdmode = 34; // círculo con cruz, como un punto de campo
			db.pdsize = -1.5; // 1,5 % de la pantalla
			const nuevas = [];
			for (const p of dibujo.puntos) {
				const punto = new datos.AcDbPoint();
				punto.position = new datos.AcGePoint3d(p.este, p.norte, p.cota ?? 0);
				nuevas.push(punto);
			}
			for (const t of dibujo.trazos) {
				const linea = new datos.AcDbPolyline();
				t.vertices.forEach((v, i) => linea.addVertexAt(i, new datos.AcGePoint2d(v.este, v.norte)));
				linea.closed = t.cerrado;
				nuevas.push(linea);
			}
			espacio.appendEntity(nuevas);
			caja = cajaDe(dibujo);
			encuadrar();
		},
		encuadrar,
		acercar(factor: number) {
			vista = { ...vista, ancho: vista.ancho / factor, alto: vista.alto / factor };
			mostrar();
		},
		async destruir() {
			await gestor.destroy();
		}
	};
}
