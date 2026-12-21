const TAU = 2 * Math.PI;
const NEWTON_ITERATIONS = 5;

export interface OrbitalElements {
	eccentricity: number;
	ascendingNode: number;
	inclination: number;
	periapsis: number;
}

export interface OrbitSamples {
	orbitPositions: Float64Array;
	noonQuats: Float64Array;
}

export interface SpinAxisElements {
	azimuth: number;
	tilt: number;
}

export function createOrbitSamples(amount: number): OrbitSamples {
	return {
		orbitPositions: new Float64Array(3 * amount),
		noonQuats: new Float64Array(4 * amount)
	};
}

export function calculateOrbitalQuat(
	outQuat: Float64Array,
	ascendingNode: number,
	inclination: number,
	periapsis: number
): Float64Array {
	const halfAn = 0.5 * ascendingNode;
	const halfInc = 0.5 * inclination;
	const halfPeri = 0.5 * periapsis;

	const sinInc = Math.sin(halfInc);
	const cosInc = Math.cos(halfInc);
	const halfDiff = halfPeri - halfAn;
	const halfSum = halfPeri + halfAn;

	outQuat[0] = sinInc * Math.cos(halfDiff);
	outQuat[1] = sinInc * Math.sin(halfDiff);
	outQuat[2] = cosInc * Math.cos(halfSum);
	outQuat[3] = cosInc * Math.sin(halfSum);

	return outQuat;
}

// EccentricAnomaly, exclude end
export function calculateEccentricSamples(
	outPoints: Float64Array,
	amount: number,
	eccentricity: number
): Float64Array {
	const semiMinor = Math.sqrt(1 - eccentricity * eccentricity);

	if (!Number.isInteger(amount) || amount <= 0) {
		throw new RangeError('invalid amount, it should be a integer and be positive.');
	}
	if (outPoints.length !== amount * 3) {
		throw new RangeError('invalid outPoints, its length should be triple of amount.');
	}
	if (eccentricity >= 1 || eccentricity < 0) {
		throw new RangeError("invalid eccentricity, it should be in range '[0,1)'.");
	}

	for (let i = 0; i < amount; ++i) {
		const base = 3 * i;
		const t = (i / amount) * TAU;
		outPoints[base] = Math.cos(t) - eccentricity;
		outPoints[base + 1] = semiMinor * Math.sin(t);
		outPoints[base + 2] = 0;
	}
	return outPoints;
}

export function calculateMeanSamples(
	outSamples: OrbitSamples,
	amount: number,
	eccentricity: number
): OrbitSamples {
	const { orbitPositions, noonQuats } = outSamples;

	if (!Number.isInteger(amount) || amount <= 0) {
		throw new RangeError('invalid amount, it should be a integer and be positive.');
	}
	if (orbitPositions.length !== amount * 3) {
		throw new RangeError('invalid orbitPositions, its length should be triple of amount.');
	}
	if (noonQuats.length !== amount * 4) {
		throw new RangeError('invalid noonQuats, its length should be quadruple of amount.');
	}
	if (eccentricity >= 1 || eccentricity < 0) {
		throw new RangeError("invalid eccentricity, it should be in range '[0,1)'.");
	}

	const semiMinor = Math.sqrt(1 - eccentricity * eccentricity);

	for (let i = 0; i < amount; ++i) {
		const basePosition = 3 * i;
		const baseQuat = 4 * i;

		const meanAnomaly = (i / amount) * TAU;

		// Solve Kepler's equation using Newton's method.
		let eccentricAnomaly = meanAnomaly;

		for (let j = 0; j < NEWTON_ITERATIONS; ++j) {
			const sinE = Math.sin(eccentricAnomaly);
			const cosE = Math.cos(eccentricAnomaly);

			const f = eccentricAnomaly - eccentricity * sinE - meanAnomaly;
			const df = 1 - eccentricity * cosE;

			eccentricAnomaly -= f / df;
		}

		const sinE = Math.sin(eccentricAnomaly);
		const cosE = Math.cos(eccentricAnomaly);

		const x = cosE - eccentricity;
		const y = semiMinor * sinE;

		orbitPositions[basePosition] = x;
		orbitPositions[basePosition + 1] = y;
		orbitPositions[basePosition + 2] = 0;

		// True anomaly + PI: hypothetical noon direction.
		const trueAnomaly = Math.atan2(y, x);
		const noonAngle = trueAnomaly + Math.PI;
		const halfNoon = 0.5 * noonAngle;

		noonQuats[baseQuat] = 0;
		noonQuats[baseQuat + 1] = 0;
		noonQuats[baseQuat + 2] = Math.sin(halfNoon);
		noonQuats[baseQuat + 3] = Math.cos(halfNoon);
	}

	return outSamples;
}

// rotate 3d(but on XY plane) point to Orbit-plane.
export function transformToOrbitalPlane(outPoints: Float64Array, quat: Float64Array): Float64Array {
	const len = outPoints.length / 3;
	if (!Number.isInteger(len)) {
		throw new RangeError('invalid outPoints, its length should be triple of amount.');
	}

	const qx = quat[0];
	const qy = quat[1];
	const qz = quat[2];
	const qw = quat[3];

	for (let i = 0; i < len; ++i) {
		const base = 3 * i;
		const x = outPoints[base];
		const y = outPoints[base + 1];
		// const z = outPoints[base + 2];

		// 2 * (qy * z - qz * y)
		const tx = 2 * (-qz * y);
		// 2 * (qz * x - qx * z)
		const ty = 2 * (qz * x);
		const tz = 2 * (qx * y - qy * x);

		outPoints[base] = x + qw * tx + (qy * tz - qz * ty);
		outPoints[base + 1] = y + qw * ty + (qz * tx - qx * tz);
		outPoints[base + 2] = qw * tz + (qx * ty - qy * tx);
	}
	return outPoints;
}

export function calculateSpinAxisQuat(
	outQuat: Float64Array,
	orbitQuat: Float64Array,
	spinAxisElements: SpinAxisElements
): Float64Array {
	if (outQuat.length !== 4) {
		throw new RangeError('invalid outQuat, its length should be 4.');
	}
	if (orbitQuat.length !== 4) {
		throw new RangeError('invalid orbitQuat, its length should be 4.');
	}

	const { azimuth, tilt } = spinAxisElements;

	if (!Number.isFinite(azimuth) || !Number.isFinite(tilt)) {
		throw new RangeError('invalid spinAxisElements, angles should be finite numbers.');
	}

	const halfAzimuth = 0.5 * azimuth;
	const halfTilt = 0.5 * tilt;

	const sinAzimuth = Math.sin(halfAzimuth);
	const cosAzimuth = Math.cos(halfAzimuth);
	const sinTilt = Math.sin(halfTilt);
	const cosTilt = Math.cos(halfTilt);

	// qLocal = qZ(azimuth) * qX(tilt)
	const localX = cosAzimuth * sinTilt;
	const localY = sinAzimuth * sinTilt;
	const localZ = sinAzimuth * cosTilt;
	const localW = cosAzimuth * cosTilt;

	// q = orbitQuat * qLocal
	const qx = orbitQuat[0];
	const qy = orbitQuat[1];
	const qz = orbitQuat[2];
	const qw = orbitQuat[3];

	outQuat[0] = qw * localX + qx * localW + qy * localZ - qz * localY;
	outQuat[1] = qw * localY - qx * localZ + qy * localW + qz * localX;
	outQuat[2] = qw * localZ + qx * localY - qy * localX + qz * localW;
	outQuat[3] = qw * localW - qx * localX - qy * localY - qz * localZ;

	return outQuat;
}
