// Conversión entre UTM zona 17 Norte (WGS 84, EPSG:32617) y latitud/longitud.
// Serie de Krüger de 6.º orden (Karney 2011): error de nanómetros dentro de la zona.

const A = 6378137; // semieje mayor WGS 84
const F = 1 / 298.257223563;
const K0 = 0.9996;
const FALSO_ESTE = 500000;
const LON0 = (-81 * Math.PI) / 180; // meridiano central de la zona 17

const N = F / (2 - F);
const N2 = N * N;
const N3 = N2 * N;
const N4 = N3 * N;
const N5 = N4 * N;
const N6 = N5 * N;
const E = Math.sqrt(F * (2 - F));
const RADIO = (A / (1 + N)) * (1 + N2 / 4 + N4 / 64 + N6 / 256);

const ALFA = [
	N / 2 - (2 / 3) * N2 + (5 / 16) * N3 + (41 / 180) * N4 - (127 / 288) * N5 + (7891 / 37800) * N6,
	(13 / 48) * N2 - (3 / 5) * N3 + (557 / 1440) * N4 + (281 / 630) * N5 - (1983433 / 1935360) * N6,
	(61 / 240) * N3 - (103 / 140) * N4 + (15061 / 26880) * N5 + (167603 / 181440) * N6,
	(49561 / 161280) * N4 - (179 / 168) * N5 + (6601661 / 7257600) * N6,
	(34729 / 80640) * N5 - (3418889 / 1995840) * N6,
	(212378941 / 319334400) * N6
];

const BETA = [
	N / 2 - (2 / 3) * N2 + (37 / 96) * N3 - (1 / 360) * N4 - (81 / 512) * N5 + (96199 / 604800) * N6,
	(1 / 48) * N2 + (1 / 15) * N3 - (437 / 1440) * N4 + (46 / 105) * N5 - (1118711 / 3870720) * N6,
	(17 / 480) * N3 - (37 / 840) * N4 - (209 / 4480) * N5 + (5569 / 90720) * N6,
	(4397 / 161280) * N4 - (11 / 504) * N5 - (830251 / 7257600) * N6,
	(4583 / 161280) * N5 - (108847 / 3991680) * N6,
	(20648693 / 638668800) * N6
];

const GRADO = Math.PI / 180;

export type Geo = { lat: number; lon: number };
export type Utm = { este: number; norte: number };

/** UTM 17N (metros) → latitud y longitud en grados (WGS 84). */
export function utm17AGeo(este: number, norte: number): Geo {
	const xi = norte / (K0 * RADIO);
	const eta = (este - FALSO_ESTE) / (K0 * RADIO);
	let xiP = xi;
	let etaP = eta;
	for (let j = 1; j <= 6; j++) {
		xiP -= BETA[j - 1] * Math.sin(2 * j * xi) * Math.cosh(2 * j * eta);
		etaP -= BETA[j - 1] * Math.cos(2 * j * xi) * Math.sinh(2 * j * eta);
	}
	const tauP = Math.sin(xiP) / Math.hypot(Math.sinh(etaP), Math.cos(xiP));
	const lon = LON0 + Math.atan2(Math.sinh(etaP), Math.cos(xiP));
	return { lat: Math.atan(tauDesdeTauP(tauP)) / GRADO, lon: lon / GRADO };
}

/** Latitud y longitud en grados (WGS 84) → UTM 17N en metros. */
export function geoAUtm17(lat: number, lon: number): Utm {
	const tau = Math.tan(lat * GRADO);
	const tauP = tauPDesdeTau(tau);
	const dLon = lon * GRADO - LON0;
	const xiP = Math.atan2(tauP, Math.cos(dLon));
	const etaP = Math.asinh(Math.sin(dLon) / Math.hypot(tauP, Math.cos(dLon)));
	let xi = xiP;
	let eta = etaP;
	for (let j = 1; j <= 6; j++) {
		xi += ALFA[j - 1] * Math.sin(2 * j * xiP) * Math.cosh(2 * j * etaP);
		eta += ALFA[j - 1] * Math.cos(2 * j * xiP) * Math.sinh(2 * j * etaP);
	}
	return { este: FALSO_ESTE + K0 * RADIO * eta, norte: K0 * RADIO * xi };
}

// τ' (tangente de la latitud conforme) a partir de τ (tangente de la latitud).
function tauPDesdeTau(tau: number) {
	const sigma = Math.sinh(E * Math.atanh((E * tau) / Math.sqrt(1 + tau * tau)));
	return tau * Math.sqrt(1 + sigma * sigma) - sigma * Math.sqrt(1 + tau * tau);
}

// Inversa de tauPDesdeTau por Newton (converge en 2 o 3 pasos).
function tauDesdeTauP(tauP: number) {
	let tau = tauP / (1 - E * E);
	for (let i = 0; i < 6; i++) {
		const t = tauPDesdeTau(tau);
		const d =
			((tauP - t) / Math.sqrt(1 + t * t)) *
			((1 + (1 - E * E) * tau * tau) / ((1 - E * E) * Math.sqrt(1 + tau * tau)));
		tau += d;
		if (Math.abs(d) < 1e-15) break;
	}
	return tau;
}
