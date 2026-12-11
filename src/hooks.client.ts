import type { HandleClientError } from '@sveltejs/kit/hooks';

// Muestra el motivo del error en la página de error para poder diagnosticarlo desde el celular.
export const handleError: HandleClientError = ({ error }) => {
	console.error(error);
	return { message: error instanceof Error ? error.message : String(error) };
};
