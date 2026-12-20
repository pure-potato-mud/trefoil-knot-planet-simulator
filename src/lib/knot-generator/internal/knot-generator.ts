const TAU = 2 * Math.PI;
const NEWTON_ITERATIONS = 3;
const COMPONENT_AMOUNT = 13;

declare const SampleAmountsBrand: unique symbol;
declare const ShapeBrand: unique symbol;

const ComponentOffset = {
	cos2t: 1,
	sin3t: 2,
	speed: 3,
	invSpeed: 4,
	radial: 5,
	sqH: 6,
	dx: 7,
	dy: 8,
	dz: 9,
	crossDxDy: 10,
	ddx: 11,
	ddy: 12
} as const;

export interface Range {
	start: number;
	stop: number;
}

export class SampleAmounts {
	declare private [SampleAmountsBrand]: 'sample-amounts';

	tAmount: number;
	uAmount: number;
	vAmount: number;

	constructor(tAmount: number, uAmount: number, vAmount: number) {
		assertAmount(tAmount, 'tAmount');
		assertAmount(uAmount, 'uAmount');
		assertAmount(vAmount, 'vAmount');

		this.tAmount = tAmount;
		this.uAmount = uAmount;
		this.vAmount = vAmount;
	}
}

export interface SampleConfig {
	sampleAmounts: SampleAmounts;
	uSampleRange: Range;
	vSampleRange: Range;
}

export class Shape {
	declare private [ShapeBrand]: 'shape';

	public readonly raRt: number;
	public readonly a: number;
	public readonly b: number;
	public readonly dArcTrigScalar: number;
	public readonly arcTrigScalar: number;

	constructor(aspectRatio: number, tubeRadius: number) {
		if (!Number.isFinite(aspectRatio)) {
			throw new RangeError('aspectRatio must be finite.');
		}
		if (!Number.isFinite(tubeRadius)) {
			throw new RangeError('tubeRadius must be finite.');
		}
		if (aspectRatio <= 0) {
			throw new RangeError('aspectRatio must be positive.');
		}
		if (tubeRadius < 0) {
			throw new RangeError('tubeRadius must not be negative.');
		}
		const raRt = aspectRatio * tubeRadius;
		if (raRt < 2) {
			throw new RangeError('aspectRatio times tubeRadius must not less than 2.');
		}
		const a = Math.sqrt(raRt * raRt - 4) / 3;
		const squaredA = a * a;
		const b = Math.sqrt(squaredA * (5 * squaredA + 4)) / raRt;
		const dArcTrigScalar = (4 * a) / raRt;
		this.raRt = raRt;
		this.a = a;
		this.b = b;
		this.dArcTrigScalar = dArcTrigScalar;
		this.arcTrigScalar = dArcTrigScalar / 3;
	}
}

export interface KnotCalculationData {
	// us: Float64Array;
	// vs: Float64Array;
	// 11 * tsLen
	// t(1): t
	// trigs(4): sin2t, cot2t, sin3t, cos3t
	// speed(2): speed, invSpeed
	// coreVelocities(3): dx, dy, dz
	// rawFrames(1): T0z
	ts: Float64Array;
	components: Float64Array;
	rotationDrifts: Float64Array;
	geometrySamples: GeometrySamples;
	integratedDrifts: Float64Array;
	us: Float64Array;
	vs: Float64Array;
}

export interface IntegratedRotationDrifts {
	integratedDrifts: Float64Array;
	thetaNet: number;
}

export interface GeometrySamples {
	localPositions: Float64Array;
	globalPositions: Float64Array;
	jacobians: Float64Array;
}

export function euclideanModulo(value: number, modulus: number): number {
	return ((value % modulus) + modulus) % modulus;
}

export function assertAmount(x: number, name: string): void {
	if (!Number.isInteger(x) || x < 1) {
		throw new RangeError(`${name} must be a positive number.`);
	}
}

export function assertFinite(x: number, name: string): void {
	if (!Number.isFinite(x)) {
		throw new RangeError(`${name} must be finite.`);
	}
}

export function validateRange(range: Range, name: string): void {
	assertFinite(range.start, `${name}.start`);
	assertFinite(range.stop, `${name}.stop`);
}

export function calculateRangeSamples(ret: Float64Array, range: Range): Float64Array {
	const amount = ret.length;
	const start = range.start;
	const stop = range.stop;
	const scalar = (stop - start) / amount;
	for (let i = 0; i < amount; ++i) {
		ret[i] = start + i * scalar;
	}
	return ret;
}

export function createKnotCalculationData(sampleAmounts: SampleAmounts): KnotCalculationData {
	const { tAmount, uAmount, vAmount } = sampleAmounts;
	assertAmount(tAmount, 'tAmount');
	assertAmount(uAmount, 'uAmount');
	assertAmount(vAmount, 'vAmount');
	const tuvAmount = tAmount * uAmount * vAmount;
	return {
		ts: new Float64Array(tAmount),
		components: new Float64Array(COMPONENT_AMOUNT * tAmount),
		rotationDrifts: new Float64Array(tAmount),
		geometrySamples: {
			localPositions: new Float64Array(3 * tuvAmount),
			globalPositions: new Float64Array(3 * tuvAmount),
			jacobians: new Float64Array(9 * tuvAmount)
		},
		integratedDrifts: new Float64Array(tAmount),
		us: new Float64Array(uAmount),
		vs: new Float64Array(vAmount)
	};
}

export function calculateKnotData(ret: KnotCalculationData, shape: Shape): KnotCalculationData {
	const { ts, components, rotationDrifts } = ret;
	const { raRt, a, b, dArcTrigScalar, arcTrigScalar } = shape;
	const tAmount = rotationDrifts.length;

	// const ts = new Float64Array(tAmount);
	// const us = generateRangeSamples(uAmount, uSampleRange);
	// const vs = generateRangeSamples(vAmount, vSampleRange);

	for (let i = 0; i < tAmount; ++i) {
		const base = COMPONENT_AMOUNT * i;
		let t = (TAU * i) / tAmount;
		const targetT = t;
		for (let iter = 0; iter < NEWTON_ITERATIONS; ++iter) {
			const angle3 = 3 * t;
			const sin3t = Math.sin(angle3);
			const cos3t = Math.cos(angle3);

			// let s = raRt * t0;
			// s(t) - s = (arcTrigScalar * sin3t + raRt * t) - (raRt * t0);
			// => s(t) - s = arcTrigScalar * sin3t + raRt * (t - t0);
			const numerator = arcTrigScalar * sin3t + raRt * (t - targetT);
			const denominator = dArcTrigScalar * cos3t + raRt;
			t -= numerator / denominator;
		}
		ts[i] = t;

		/* Pre-calculate */
		const sin1t = Math.sin(t);
		const cos1t = Math.cos(t);
		const sin2t = 2 * sin1t * cos1t;
		const cos2t = cos1t * cos1t - sin1t * sin1t;
		const sin3t = sin2t * cos1t + cos2t * sin1t;
		const cos3t = cos2t * cos1t - sin2t * sin1t;
		const aSin3t = a * sin3t;
		const aCos3t = a * cos3t;
		const speed = dArcTrigScalar * cos3t + raRt;
		const invSpeed = 1 / speed;

		/* Position: x, y, z */
		const radial = aCos3t + 1;

		/* Velocities: dx, dy, dz */
		const velTangential = 2 * radial;
		const velRadial = 3 * aSin3t;
		const dx = -velTangential * sin2t - velRadial * cos2t;
		const dy = velTangential * cos2t - velRadial * sin2t;
		const dz = 3 * b * cos3t;

		/* Accelerations: ddx, ddy, ddz */
		const accTangential = 12 * aSin3t;
		const accRadial = 13 * aCos3t + 4;
		const ddx = accTangential * sin2t - accRadial * cos2t;
		const ddy = -accTangential * cos2t - accRadial * sin2t;

		/* RawFrames: T0x, T0y, T0z, U0x, U0y, U0z, V0x, V0y, V0z */
		const sqH = dx * dx + dy * dy;
		// const sqH = velTangential * velTangential + velRadial * velRadial;

		const t0z = dz * invSpeed;

		/* rawFramesDerivatives: dT0x, dT0y, dT0z, dU0x, dU0y, dU0z, dV0x, dV0y, dV0z */

		const corssDxDy = dx * ddy - dy * ddx;

		/* rotationDrifts: drifts */
		const drift = (t0z * corssDxDy) / sqH;

		/* Package */
		components[base] = sin2t;
		components[base + ComponentOffset.cos2t] = cos2t;
		components[base + ComponentOffset.sin3t] = sin3t;

		components[base + ComponentOffset.radial] = radial;
		components[base + ComponentOffset.speed] = speed;
		components[base + ComponentOffset.invSpeed] = invSpeed;
		components[base + ComponentOffset.sqH] = sqH;

		components[base + ComponentOffset.dx] = dx;
		components[base + ComponentOffset.dy] = dy;
		components[base + ComponentOffset.dz] = dz;

		components[base + ComponentOffset.crossDxDy] = corssDxDy;

		components[base + ComponentOffset.ddx] = ddx;
		components[base + ComponentOffset.ddy] = ddy;

		rotationDrifts[i] = drift;
	}

	return ret;
}

export function integrateRotationDrifts(data: KnotCalculationData): number {
	const { ts, rotationDrifts, integratedDrifts } = data;
	const len = rotationDrifts.length;

	if (len < 2 || len !== ts.length) {
		throw new RangeError('Invalid rotation drift arrays.');
	}

	// const integratedDrifts = new Float64Array(count);

	for (let i = 1; i < len; ++i) {
		const dt = ts[i] - ts[i - 1];

		integratedDrifts[i] =
			integratedDrifts[i - 1] + 0.5 * (rotationDrifts[i - 1] + rotationDrifts[i]) * dt;
	}

	const last = len - 1;
	const finalDt = TAU - ts[last];

	const driftWhenTau =
		integratedDrifts[last] + 0.5 * (rotationDrifts[last] + rotationDrifts[0]) * finalDt;

	const thetaNet = euclideanModulo(driftWhenTau, TAU);

	return thetaNet;
}

export function assembleGeometrySamples(
	shape: Shape,
	knotCalculationData: KnotCalculationData,
	thetaNet: number,
	uSampleRange: Range,
	vSampleRange: Range
): GeometrySamples {
	const { raRt, b, arcTrigScalar } = shape;
	const { components, rotationDrifts, ts, us, vs, geometrySamples, integratedDrifts } =
		knotCalculationData;
	const { localPositions, globalPositions, jacobians } = geometrySamples;
	const invArcLengthWhenTau = 1 / (raRt * TAU);
	const tAmount = rotationDrifts.length;
	const uAmount = us.length;
	const vAmount = vs.length;

	validateRange(uSampleRange, 'uSampleRange');
	validateRange(vSampleRange, 'vSampleRange');

	calculateRangeSamples(us, uSampleRange);
	calculateRangeSamples(vs, vSampleRange);

	// Trig cache
	const trigUs = new Float64Array(2 * uAmount);
	for (let i = 0; i < uAmount; ++i) {
		const u = us[i];
		const base = 2 * i;
		trigUs[base] = Math.sin(u);
		trigUs[base + 1] = Math.cos(u);
	}

	for (let i = 0; i < tAmount; ++i) {
		const base = i * COMPONENT_AMOUNT;

		const t = ts[i];

		const sin2t = components[base];
		const cos2t = components[base + ComponentOffset.cos2t];
		const sin3t = components[base + ComponentOffset.sin3t];
		const radial = components[base + ComponentOffset.radial];
		const speed = components[base + ComponentOffset.speed];
		const invSpeed = components[base + ComponentOffset.invSpeed];
		const crossDxDy = components[base + ComponentOffset.crossDxDy];
		const sqH = components[base + ComponentOffset.sqH];
		const dx = components[base + ComponentOffset.dx];
		const dy = components[base + ComponentOffset.dy];
		const dz = components[base + ComponentOffset.dz];
		const ddx = components[base + ComponentOffset.ddx];
		const ddy = components[base + ComponentOffset.ddy];

		const drift = rotationDrifts[i];
		const integratedDrift = integratedDrifts[i];

		const bSin3t = b * sin3t;
		const arcLength = arcTrigScalar * sin3t + raRt * t;
		const x = radial * cos2t;
		const y = radial * sin2t;
		const z = bSin3t;

		const ddz = -9 * bSin3t;

		const h = Math.sqrt(sqH);
		const invH = 1 / h;
		const invSpeedH = invSpeed * invH;
		const horizScale = dz * invSpeedH;
		// const t0x = dx * invSpeed;
		// const t0y = dy * invSpeed;
		// const t0z = dz * invSpeed;
		const u0x = dy * invH;
		const u0y = -dx * invH;
		const u0z = 0;
		const v0x = dx * horizScale;
		const v0y = dy * horizScale;
		const v0z = -h * invSpeed;

		const invCbSpeed = invSpeed * invSpeed * invSpeed;
		const invCbH = invH * invH * invH;
		const k = dx * ddx + dy * ddy;
		const d = k + dz * ddz;
		const dxDz = dx * dz;
		const dyDz = dy * dz;
		const invCbSpeedH = invCbSpeed * invH;
		const invSpeedCbH = invSpeed * invCbH;
		const derivativeCorrection = d * invCbSpeedH + k * invSpeedCbH;
		// const dt0x = ddx * invSpeed - dx * d * invCbSpeed;
		// const dt0y = ddy * invSpeed - dy * d * invCbSpeed;
		// const dt0z = ddz * invSpeed - dz * d * invCbSpeed;
		const du0x = dx * crossDxDy * invCbH;
		const du0y = dy * crossDxDy * invCbH;
		const du0z = 0;
		const dv0x = (ddx * dz + dx * ddz) * invSpeedH - dxDz * derivativeCorrection;
		const dv0y = (ddy * dz + dy * ddz) * invSpeedH - dyDz * derivativeCorrection;
		const dv0z = h * d * invCbSpeed - k * invSpeedH;

		const alphaScalar = thetaNet * invArcLengthWhenTau;
		const alpha = alphaScalar * arcLength - integratedDrift;
		const dAlpha = alphaScalar * speed - drift;

		const sinAlpha = Math.sin(alpha);
		const cosAlpha = Math.cos(alpha);

		// const tx = t0x;
		// const ty = t0y;
		// const tz = t0z;
		const ux = v0x * sinAlpha + u0x * cosAlpha;
		const uy = v0y * sinAlpha + u0y * cosAlpha;
		const uz = v0z * sinAlpha + u0z * cosAlpha;
		const vx = v0x * cosAlpha - u0x * sinAlpha;
		const vy = v0y * cosAlpha - u0y * sinAlpha;
		const vz = v0z * cosAlpha - u0z * sinAlpha;

		// const dtx = dt0x;
		// const dty = dt0y;
		// const dtz = dt0z;
		const dux = dv0x * sinAlpha + du0x * cosAlpha + dAlpha * vx;
		const duy = dv0y * sinAlpha + du0y * cosAlpha + dAlpha * vy;
		const duz = dv0z * sinAlpha + du0z * cosAlpha + dAlpha * vz;
		const dvx = dv0x * cosAlpha - du0x * sinAlpha - dAlpha * ux;
		const dvy = dv0y * cosAlpha - du0y * sinAlpha - dAlpha * uy;
		const dvz = dv0z * cosAlpha - du0z * sinAlpha - dAlpha * uz;

		const baseT = i * uAmount;
		for (let j = 0; j < uAmount; ++j) {
			const u = us[j];
			const baseTu = (baseT + j) * vAmount;
			const baseTrigUs = 2 * j;
			const sinU = trigUs[baseTrigUs];
			const cosU = trigUs[baseTrigUs + 1];
			for (let k = 0; k < vAmount; ++k) {
				const v = vs[k];
				const baseTuv = baseTu + k;
				const basePos = 3 * baseTuv;

				localPositions[basePos] = t;
				localPositions[basePos + 1] = u;
				localPositions[basePos + 2] = v;

				const radialX = sinU * vx + cosU * ux;
				const radialY = sinU * vy + cosU * uy;
				const radialZ = sinU * vz + cosU * uz;

				globalPositions[basePos] = x + v * radialX;
				globalPositions[basePos + 1] = y + v * radialY;
				globalPositions[basePos + 2] = z + v * radialZ;

				const baseJacob = 9 * baseTuv;
				jacobians[baseJacob] = dx + v * (sinU * dvx + cosU * dux);
				jacobians[baseJacob + 1] = dy + v * (sinU * dvy + cosU * duy);
				jacobians[baseJacob + 2] = dz + v * (sinU * dvz + cosU * duz);
				jacobians[baseJacob + 3] = v * (cosU * vx - sinU * ux);
				jacobians[baseJacob + 4] = v * (cosU * vy - sinU * uy);
				jacobians[baseJacob + 5] = v * (cosU * vz - sinU * uz);
				jacobians[baseJacob + 6] = radialX;
				jacobians[baseJacob + 7] = radialY;
				jacobians[baseJacob + 8] = radialZ;
			}
		}
	}

	return geometrySamples;
}

export function calculateSurfaceNormal(outNormals: Float64Array, geometrySamples: GeometrySamples) {
	const { jacobians } = geometrySamples;
	const len = jacobians.length / 9;
	for (let i = 0; i < len; ++i) {
		const baseNor = 3 * i;
		const baseJacob = 9 * i;
		const PhiTx = jacobians[baseJacob];
		const PhiTy = jacobians[baseJacob + 1];
		const PhiTz = jacobians[baseJacob + 2];
		const PhiUx = jacobians[baseJacob + 3];
		const PhiUy = jacobians[baseJacob + 4];
		const PhiUz = jacobians[baseJacob + 5];

		const crossTuX = PhiTy * PhiUz - PhiTz * PhiUy;
		const corssTuY = PhiTz * PhiUx - PhiTx * PhiUz;
		const crossTuZ = PhiTx * PhiUy - PhiTy * PhiUx;
		const invCorssNorm =
			1 / Math.sqrt(crossTuX * crossTuX + corssTuY * corssTuY + crossTuZ * crossTuZ);

		outNormals[baseNor] = -crossTuX * invCorssNorm;
		outNormals[baseNor + 1] = -corssTuY * invCorssNorm;
		outNormals[baseNor + 2] = -crossTuZ * invCorssNorm;
	}
	return outNormals;
}
