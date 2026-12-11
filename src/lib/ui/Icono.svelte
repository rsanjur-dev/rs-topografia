<script lang="ts">
	// Iconos de archivo e historial. Las herramientas usan los SVG del complemento de FreeCAD.
	export type NombreIcono =
		| 'menu'
		| 'nuevo'
		| 'abrir'
		| 'guardar'
		| 'deshacer'
		| 'rehacer'
		| 'cerrar'
		| 'centrar'
		| 'teclado'
		| 'recuadro'
		| 'linea'
		| 'poligono';

	let { nombre }: { nombre: NombreIcono } = $props();
</script>

<svg
	viewBox="0 0 24 24"
	width="24"
	height="24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if nombre === 'menu'}
		<path d="M4 6h16M4 12h16M4 18h16" />
	{:else if nombre === 'nuevo'}
		<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
		<path d="M14 3v5h5M12 11v6M9 14h6" />
	{:else if nombre === 'abrir'}
		<path d="M3 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v1" />
		<path d="M3 7v10a2 2 0 0 0 2 2h12.5a2 2 0 0 0 1.9-1.4L21.5 12H7.2a2 2 0 0 0-1.9 1.4L3 19" />
	{:else if nombre === 'guardar'}
		<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" />
		<path d="M8 3v5h7V3M8 21v-7h8v7" />
	{:else if nombre === 'deshacer'}
		<path d="M9 14 4 9l5-5" />
		<path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
	{:else if nombre === 'rehacer'}
		<path d="m15 14 5-5-5-5" />
		<path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
	{:else if nombre === 'cerrar'}
		<path d="M6 6l12 12M18 6 6 18" />
	{:else if nombre === 'centrar'}
		<circle cx="12" cy="12" r="3" />
		<path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
	{:else if nombre === 'teclado'}
		<rect x="3" y="6" width="18" height="12" rx="2" />
		<path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10" />
	{:else if nombre === 'recuadro'}
		<rect x="4" y="4" width="16" height="16" rx="1" stroke-dasharray="3 3" />
		<circle cx="10" cy="11" r="1.2" fill="currentColor" />
		<circle cx="15" cy="15" r="1.2" fill="currentColor" />
	{:else if nombre === 'linea'}
		<path d="M4 18 10 8l5 6 5-9" />
		<circle cx="4" cy="18" r="1.6" fill="currentColor" />
		<circle cx="20" cy="5" r="1.6" fill="currentColor" />
	{:else if nombre === 'poligono'}
		<path d="M5 8 12 4l7 5-2 10H7z" fill="currentColor" fill-opacity="0.15" />
	{/if}
</svg>
