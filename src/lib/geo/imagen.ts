// Adaptador del proveedor de imagen satelital (F9). Para cambiar de proveedor basta con
// otra función que devuelva un ProveedorImagen.

export type ProveedorImagen = {
	/** URL de la tesela x, y del zoom z (esquema XYZ de 256 px). */
	url(z: number, x: number, y: number): string;
	/** Texto de atribución que se muestra sobre la imagen. */
	atribucion: string;
};

/** Esri World Imagery con una clave de ArcGIS Location Platform (privilegio de basemaps). */
export function proveedorEsri(clave: string): ProveedorImagen {
	const token = encodeURIComponent(clave);
	return {
		url: (z, x, y) =>
			`https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}?token=${token}`,
		// «Powered by Esri» más el copyrightText del servicio World Imagery.
		atribucion:
			'Powered by Esri · Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community'
	};
}

/**
 * Proveedor configurado al compilar. La clave sale del secreto PUBLIC_ESRI_API_KEY del repo;
 * sin clave no hay vista satelital y el botón queda desactivado.
 */
export const proveedorSatelital: ProveedorImagen | null = __CLAVE_ESRI__
	? proveedorEsri(__CLAVE_ESRI__)
	: null;
