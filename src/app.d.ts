// Ver https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	/** Clave de Esri inyectada al compilar (vite.config.ts); cadena vacía si no hay. */
	const __CLAVE_ESRI__: string;

	namespace App {
		interface Platform {
			env: Env;
			ctx: ExecutionContext;
			caches: CacheStorage;
			cf?: IncomingRequestCfProperties;
		}
	}
}

export {};
