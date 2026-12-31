import {
	assertAmount,
	calculateRangeSamples,
	det,
	euclideanModulo,
	INV_TAU,
	TAU
} from '$lib/shared';
import type { Range } from '$lib/types';

import type {
	GeometrySamples,
	KnotCalculationData,
	KnotCore,
	SampleAmounts,
	Shape,
	ShapeCache
} from './types';

const NEWTON_ITERATIONS = 3;
const COMPONENT_AMOUNT = 13;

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
	ddy: 12,
	size: 13
} as const;

export function validateSampleAmounts(sampleAmounts: SampleAmounts): void {
	const { tAmount, uAmount, vAmount } = sampleAmounts;
	assertAmount(tAmount, 'tAmount');
	assertAmount(uAmount, 'uAmount');
	assertAmount(vAmount, 'vAmount');
}

export function updateShapeCache(cache: ShapeCache, shape: Shape) {
	const { aspectRatio, tubeRadius } = shape;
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
	const arcTrigScalar = dArcTrigScalar / 3;

	cache.raRt = raRt;
	cache.a = a;
	cache.b = b;
	cache.dArcTrigScalar = dArcTrigScalar;
	cache.arcTrigScalar = arcTrigScalar;
	return cache;
}

// there is no sampleAmount validation in this funciton
export function createKnotCalculationData(
	sampleAmounts: SampleAmounts,
	isIncludeEnd: [boolean, boolean, boolean],
	isDebugging: boolean
): KnotCalculationData {
	const { tAmount, uAmount, vAmount } = sampleAmounts;

	const tuvAmount = tAmount * uAmount * vAmount;
	return {
		core: {
			isEndIncluded: isIncludeEnd,
			geometrySamples: {
				localPositions: new Float64Array(3 * tuvAmount),
				globalPositions: new Float64Array(3 * tuvAmount),
				jacobians: new Float64Array(9 * tuvAmount)
			},
			ts: new Float64Array(tAmount),
			us: new Float64Array(uAmount),
			vs: new Float64Array(vAmount),
			components: new Float64Array(ComponentOffset.size * tAmount),
			rotationDrifts: new Float64Array(tAmount),
			integratedDrifts: new Float64Array(tAmount)
		},
		debug: isDebugging
			? {
					alphas: new Float64Array(tAmount),
					dAlphas: new Float64Array(tAmount),
					rawFrame: new Float64Array(6 * tAmount),
					derivativeRawFrame: new Float64Array(6 * tAmount),
					frame: new Float64Array(6 * tAmount),
					derivativeFrame: new Float64Array(6 * tAmount)
				}
			: undefined
	};
}

export function calculateKnotData(ret: KnotCore, shape: ShapeCache): KnotCore {
	const { isEndIncluded, ts, components, rotationDrifts } = ret;
	const { raRt, a, b, dArcTrigScalar, arcTrigScalar } = shape;
	const tAmount = ts.length;
	const tRatio = TAU / (isEndIncluded[0] ? tAmount - 1 : tAmount);

	for (let i = 0; i < tAmount; ++i) {
		const idx = COMPONENT_AMOUNT * i;
		let t = i * tRatio;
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

		const corssDxDy = det(dx, dy, ddx, ddy);

		/* rotationDrifts: drifts */
		const drift = (t0z * corssDxDy) / sqH;

		/* Package */
		ts[i] = t;

		components[idx] = sin2t;
		components[idx + ComponentOffset.cos2t] = cos2t;
		components[idx + ComponentOffset.sin3t] = sin3t;

		components[idx + ComponentOffset.radial] = radial;
		components[idx + ComponentOffset.speed] = speed;
		components[idx + ComponentOffset.invSpeed] = invSpeed;
		components[idx + ComponentOffset.sqH] = sqH;

		components[idx + ComponentOffset.dx] = dx;
		components[idx + ComponentOffset.dy] = dy;
		components[idx + ComponentOffset.dz] = dz;

		components[idx + ComponentOffset.crossDxDy] = corssDxDy;

		components[idx + ComponentOffset.ddx] = ddx;
		components[idx + ComponentOffset.ddy] = ddy;

		rotationDrifts[i] = drift;
	}

	return ret;
}

export function integrateRotationDrifts(data: KnotCore): number {
	const { isEndIncluded, ts, rotationDrifts, integratedDrifts } = data;
	const len = rotationDrifts.length;

	for (let i = 1; i < len; ++i) {
		const dt = ts[i] - ts[i - 1];

		integratedDrifts[i] =
			integratedDrifts[i - 1] + 0.5 * (rotationDrifts[i - 1] + rotationDrifts[i]) * dt;
	}

	const last = len - 1;
	const finalDt = TAU - ts[last];

	const driftWhenTau = isEndIncluded[0]
		? integratedDrifts[last]
		: integratedDrifts[last] + 0.5 * (rotationDrifts[last] + rotationDrifts[0]) * finalDt;

	const thetaNet = euclideanModulo(driftWhenTau, TAU);

	return thetaNet;
}

export function assembleGeometrySamples(
	shape: ShapeCache,
	knotCalculationData: KnotCalculationData,
	thetaNet: number,
	uSampleRange: Range,
	vSampleRange: Range
): GeometrySamples {
	const { core, debug } = knotCalculationData;
	const { raRt, b, arcTrigScalar } = shape;
	const {
		isEndIncluded,
		components,
		rotationDrifts,
		ts,
		us,
		vs,
		geometrySamples,
		integratedDrifts
	} = core;
	const { localPositions, globalPositions, jacobians } = geometrySamples;
	const invArcLengthWhenTau = 1 / (raRt * TAU);
	const tAmount = ts.length;
	const uAmount = us.length;
	const vAmount = vs.length;

	calculateRangeSamples(us, uSampleRange, isEndIncluded[1]);
	calculateRangeSamples(vs, vSampleRange, isEndIncluded[2]);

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

		if (debug) {
			const baseDebug = 6 * i;

			const { alphas, dAlphas, rawFrame, derivativeRawFrame, frame, derivativeFrame } = debug;

			alphas[i] = alpha;
			dAlphas[i] = dAlpha;

			rawFrame[baseDebug] = u0x;
			rawFrame[baseDebug + 1] = u0y;
			rawFrame[baseDebug + 2] = u0z;
			rawFrame[baseDebug + 3] = v0x;
			rawFrame[baseDebug + 4] = v0y;
			rawFrame[baseDebug + 5] = v0z;

			derivativeRawFrame[baseDebug] = du0x;
			derivativeRawFrame[baseDebug + 1] = du0y;
			derivativeRawFrame[baseDebug + 2] = du0z;
			derivativeRawFrame[baseDebug + 3] = dv0x;
			derivativeRawFrame[baseDebug + 4] = dv0y;
			derivativeRawFrame[baseDebug + 5] = dv0z;

			frame[baseDebug] = ux;
			frame[baseDebug + 1] = uy;
			frame[baseDebug + 2] = uz;
			frame[baseDebug + 3] = vx;
			frame[baseDebug + 4] = vy;
			frame[baseDebug + 5] = vz;

			derivativeFrame[baseDebug] = dux;
			derivativeFrame[baseDebug + 1] = duy;
			derivativeFrame[baseDebug + 2] = duz;
			derivativeFrame[baseDebug + 3] = dvx;
			derivativeFrame[baseDebug + 4] = dvy;
			derivativeFrame[baseDebug + 5] = dvz;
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

		const crossTuX = det(PhiTy, PhiTz, PhiUy, PhiUz);
		const corssTuY = det(PhiTz, PhiTx, PhiUz, PhiUx);
		const crossTuZ = det(PhiTx, PhiTy, PhiUx, PhiUy);
		const invCorssNorm =
			1 / Math.sqrt(crossTuX * crossTuX + corssTuY * corssTuY + crossTuZ * crossTuZ);

		outNormals[baseNor] = -crossTuX * invCorssNorm;
		outNormals[baseNor + 1] = -corssTuY * invCorssNorm;
		outNormals[baseNor + 2] = -crossTuZ * invCorssNorm;
	}
	return outNormals;
}

export function calculateIndices(
	indeces: Uint32Array,
	sampleAmounts: SampleAmounts,
	isEndIncluded: [boolean, boolean, boolean]
): Uint32Array {
	const { tAmount: rawTAmount, uAmount: rawUAmount, vAmount } = sampleAmounts;
	assertAmount(rawTAmount, 'tAmount');
	assertAmount(rawUAmount, 'uAmount');
	const tAmount = isEndIncluded[0] ? rawTAmount - 1 : rawTAmount;
	const uAmount = isEndIncluded[1] ? rawUAmount - 1 : rawUAmount;
	if (vAmount !== 1) {
		throw new RangeError('vAmount should be 1.');
	}

	for (let i = 0; i < tAmount; ++i) {
		const i1 = (i + 1) % rawTAmount;
		const baseT = i * uAmount;
		const baseRawT = i * rawUAmount;
		const baseRawT1 = i1 * rawUAmount;
		for (let j = 0; j < uAmount; ++j) {
			const j1 = (j + 1) % rawUAmount;
			const baseTu = baseRawT + j;
			const baseTu1 = baseRawT + j1;
			const baseT1u = baseRawT1 + j;
			const baseT1u1 = baseRawT1 + j1;
			const base = 6 * (baseT + j);

			indeces[base] = baseTu;
			indeces[base + 1] = baseTu1;
			indeces[base + 2] = baseT1u;
			indeces[base + 3] = baseT1u;
			indeces[base + 4] = baseTu1;
			indeces[base + 5] = baseT1u1;
		}
	}

	return indeces;
}

export function calculateKnotUvs(
	uvs: Float32Array,
	sampleAmounts: SampleAmounts,
	geometrySamples: GeometrySamples
) {
	const { tAmount, uAmount, vAmount } = sampleAmounts;
	assertAmount(tAmount, 'tAmount');
	assertAmount(uAmount, 'uAmount');
	if (vAmount !== 1) {
		throw new RangeError('vAmount should be 1.');
	}

	const { localPositions } = geometrySamples;

	for (let i = 0; i < tAmount; ++i) {
		const baseT = i * uAmount;
		for (let j = 0; j < uAmount; ++j) {
			const base = baseT + j;
			const baseUv = 2 * base;
			const basePos = 3 * base;

			uvs[baseUv] = localPositions[basePos] * INV_TAU;
			uvs[baseUv + 1] = localPositions[basePos + 1] * INV_TAU;
		}
	}

	return uvs;
}
