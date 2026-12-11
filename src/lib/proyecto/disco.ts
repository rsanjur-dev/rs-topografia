// Guardar y Abrir como en una app de escritorio (F7). En Chromium se usa la File System Access
// API y Guardar reescribe el mismo archivo; en Safari/iOS y Firefox se descarga el archivo.

import { EXTENSION } from './archivo';

type Escribible = { write(datos: string): Promise<void>; close(): Promise<void> };
export type ManijaArchivo = {
	name: string;
	getFile(): Promise<File>;
	createWritable(): Promise<Escribible>;
};
type TiposArchivo = { description: string; accept: Record<string, string[]> }[];
type VentanaConArchivos = Window & {
	showSaveFilePicker?: (o: {
		suggestedName: string;
		types: TiposArchivo;
	}) => Promise<ManijaArchivo>;
	showOpenFilePicker?: (o: {
		types: TiposArchivo;
		excludeAcceptAllOption?: boolean;
	}) => Promise<ManijaArchivo[]>;
};

const TIPO_RSTOPO = { 'application/json': [EXTENSION] };
const TIPOS_ABRIR: TiposArchivo = [
	{
		description: 'Proyecto o informe de Sight',
		accept: { 'application/json': [EXTENSION], 'text/plain': ['.asc', '.txt'] }
	}
];

const ventana = () => window as VentanaConArchivos;

export const puedeReescribir = () => typeof ventana().showSaveFilePicker === 'function';

export class Cancelado extends Error {}

/**
 * Guarda el texto. Con manija reescribe ese archivo; sin ella pregunta dónde guardar (o descarga).
 * Devuelve la manija para que el próximo Guardar reescriba el mismo archivo.
 */
export async function guardarTexto(
	texto: string,
	nombreSugerido: string,
	manija: ManijaArchivo | null
): Promise<ManijaArchivo | null> {
	const v = ventana();
	if (!manija && v.showSaveFilePicker) {
		try {
			manija = await v.showSaveFilePicker({
				suggestedName: nombreSugerido + EXTENSION,
				types: [{ description: 'Proyecto de RS Topografía', accept: TIPO_RSTOPO }]
			});
		} catch (e) {
			if (e instanceof DOMException && e.name === 'AbortError') throw new Cancelado();
			throw e;
		}
	}
	if (manija) {
		const escritor = await manija.createWritable();
		await escritor.write(texto);
		await escritor.close();
		return manija;
	}
	descargar(texto, nombreSugerido + EXTENSION);
	return null;
}

function descargar(texto: string, nombre: string) {
	const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
	const a = document.createElement('a');
	a.href = url;
	a.download = nombre;
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Abre con el selector del sistema si existe; null si no existe (usar un input de archivo). */
export async function elegirParaAbrir(): Promise<ManijaArchivo | null> {
	const v = ventana();
	if (!v.showOpenFilePicker) return null;
	try {
		const [manija] = await v.showOpenFilePicker({ types: TIPOS_ABRIR });
		return manija;
	} catch (e) {
		if (e instanceof DOMException && e.name === 'AbortError') throw new Cancelado();
		throw e;
	}
}
