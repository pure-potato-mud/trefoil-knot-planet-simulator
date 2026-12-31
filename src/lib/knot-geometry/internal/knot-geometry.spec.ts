import { describe, expect, it } from 'vitest';

import type { Range } from '$lib/types';

import {
	assembleGeometrySamples,
	calculateKnotData,
	createKnotCalculationData,
	integrateRotationDrifts,
	updateShapeCache
} from './knot-geometry';
import type { KnotCore, Shape, ShapeCache } from './types';

const TAU = 2 * Math.PI;

// Exact comparisons and numerical comparisons are deliberately configured separately.
// Adjust these constants to tune the whole spec without editing individual assertions.
const PRECISION_EXACT = 12;
const PRECISION_NUMERICAL = 5;

const defaultTAmount = 9;
const defaultUAmount = 4;
const defaultVAmount = 3;
const TEST_SHAPE: Shape = {
	aspectRatio: 8,
	tubeRadius: 0.5
};

function assertNonZeroBuffer(buffer: ArrayLike<number>, name: string) {
	for (let i = 0; i < buffer.length; ++i) {
		if (buffer[i] !== 0) return;
	}
	expect.fail(`${name} is all zeros`);
}

function makeShapeCache(shape = TEST_SHAPE): ShapeCache {
	return updateShapeCache({ raRt: 0, a: 0, b: 0, dArcTrigScalar: 0, arcTrigScalar: 0 }, shape);
}

function closeTo(actual: number, expected: number, epsilon = PRECISION_NUMERICAL) {
	expect(actual).toBeCloseTo(expected, epsilon);
}

function vectorLength(x: number, y: number, z: number) {
	return Math.hypot(x, y, z);
}

function dot(ax: number, ay: number, az: number, bx: number, by: number, bz: number) {
	return ax * bx + ay * by + az * bz;
}

function curve(shape: ShapeCache, t: number): [number, number, number] {
	const radial = 1 + shape.a * Math.cos(3 * t);
	return [radial * Math.cos(2 * t), radial * Math.sin(2 * t), shape.b * Math.sin(3 * t)];
}

function curveDerivative(shape: ShapeCache, t: number): [number, number, number] {
	const radial = 1 + shape.a * Math.cos(3 * t);
	const radialDerivative = -3 * shape.a * Math.sin(3 * t);
	return [
		radialDerivative * Math.cos(2 * t) - 2 * radial * Math.sin(2 * t),
		radialDerivative * Math.sin(2 * t) + 2 * radial * Math.cos(2 * t),
		3 * shape.b * Math.cos(3 * t)
	];
}

function curveSecondDerivative(shape: ShapeCache, t: number): [number, number, number] {
	const radial = 1 + shape.a * Math.cos(3 * t);
	const radialDerivative = -3 * shape.a * Math.sin(3 * t);
	const radialSecondDerivative = -9 * shape.a * Math.cos(3 * t);
	return [
		(radialSecondDerivative - 4 * radial) * Math.cos(2 * t) -
			4 * radialDerivative * Math.sin(2 * t),
		(radialSecondDerivative - 4 * radial) * Math.sin(2 * t) +
			4 * radialDerivative * Math.cos(2 * t),
		-9 * shape.b * Math.sin(3 * t)
	];
}

// Independent monotone bisection reference for the equal-arc-length parameter.
function referenceParameter(shape: ShapeCache, targetArcLength: number): number {
	const arcLength = (t: number) => shape.raRt * t + shape.arcTrigScalar * Math.sin(3 * t);
	let low = 0;
	let high = TAU;
	for (let i = 0; i < 100; ++i) {
		const middle = (low + high) / 2;
		if (arcLength(middle) < targetArcLength) low = middle;
		else high = middle;
	}
	return (low + high) / 2;
}

function createCore(tAmount: number, includeEnd = false): KnotCore {
	return createKnotCalculationData(
		{ tAmount, uAmount: 1, vAmount: 1 },
		[includeEnd, false, false],
		false
	).core;
}

describe('updateShapeCache', () => {
	it('derives the cache from the user-defined Shape constraint', () => {
		const shape = makeShapeCache();
		const raRt = TEST_SHAPE.aspectRatio * TEST_SHAPE.tubeRadius;
		const a = Math.sqrt(raRt * raRt - 4) / 3;
		const b = Math.sqrt(a * a * (5 * a * a + 4)) / raRt;
		const dArcTrigScalar = (4 * a) / raRt;

		closeTo(shape.raRt, raRt, PRECISION_EXACT);
		closeTo(shape.a, a, PRECISION_EXACT);
		closeTo(shape.b, b, PRECISION_EXACT);
		closeTo(shape.dArcTrigScalar, dArcTrigScalar, PRECISION_EXACT);
		closeTo(shape.arcTrigScalar, dArcTrigScalar / 3, PRECISION_EXACT);
	});

	it('rejects invalid Shape values and values outside the supported constraint', () => {
		const cache = makeShapeCache();
		expect(() => updateShapeCache(cache, { aspectRatio: 0, tubeRadius: 1 })).toThrow(RangeError);
		expect(() => updateShapeCache(cache, { aspectRatio: 1, tubeRadius: -1 })).toThrow(RangeError);
		expect(() => updateShapeCache(cache, { aspectRatio: Number.NaN, tubeRadius: 1 })).toThrow(
			RangeError
		);
		expect(() =>
			updateShapeCache(cache, { aspectRatio: 1, tubeRadius: Number.POSITIVE_INFINITY })
		).toThrow(RangeError);
		expect(() => updateShapeCache(cache, { aspectRatio: 3, tubeRadius: 0.5 })).toThrow(RangeError);
	});

	it('allows the boundary raRt = 2', () => {
		const cache = makeShapeCache({ aspectRatio: 4, tubeRadius: 0.5 });
		closeTo(cache.raRt, 2, PRECISION_EXACT);
		closeTo(cache.a, 0, PRECISION_EXACT);
		closeTo(cache.b, 0, PRECISION_EXACT);
	});
});

describe('calculateKnotData', () => {
	it('samples the closed curve by approximately equal arc-length intervals', () => {
		const shape = makeShapeCache();
		const amount = 17;
		const core = createCore(amount);
		calculateKnotData(core, shape);

		for (let i = 0; i < amount; ++i) {
			const expected = referenceParameter(shape, (i / amount) * shape.raRt * TAU);
			closeTo(core.ts[i], expected, PRECISION_NUMERICAL);
		}
	});

	it('includes the terminal parameter only when the t endpoint is included', () => {
		const shape = makeShapeCache();
		const open = createCore(defaultTAmount, false);
		const closed = createCore(defaultTAmount, true);
		calculateKnotData(open, shape);
		calculateKnotData(closed, shape);

		closeTo(open.ts[0], 0, PRECISION_EXACT);
		expect(open.ts[defaultTAmount - 1]).toBeLessThan(TAU);
		closeTo(closed.ts[0], 0, PRECISION_EXACT);
		closeTo(closed.ts[defaultTAmount - 1], TAU, PRECISION_NUMERICAL);
	});

	it('stores analytic first and second derivatives of the knot curve', () => {
		const shape = makeShapeCache();
		const core = createCore(13);
		calculateKnotData(core, shape);

		for (let i = 0; i < core.ts.length; ++i) {
			const t = core.ts[i];
			const [dx, dy, dz] = curveDerivative(shape, t);
			const [ddx, ddy, ddz] = curveSecondDerivative(shape, t);
			void ddz;
			const base = i * 13;

			closeTo(core.components[base + 7], dx);
			closeTo(core.components[base + 8], dy);
			closeTo(core.components[base + 9], dz);
			closeTo(core.components[base + 11], ddx);
			closeTo(core.components[base + 12], ddy);
		}
	});

	it('keeps the general curve speed equal to the Shape-constrained simplified speed', () => {
		const shape = makeShapeCache();
		const core = createCore(19);
		calculateKnotData(core, shape);

		for (let i = 0; i < core.ts.length; ++i) {
			const [dx, dy, dz] = curveDerivative(shape, core.ts[i]);
			const generalSpeed = vectorLength(dx, dy, dz);
			const simplifiedSpeed = shape.raRt + shape.dArcTrigScalar * Math.cos(3 * core.ts[i]);
			closeTo(core.components[i * 13 + 3], generalSpeed, PRECISION_NUMERICAL);
			closeTo(core.components[i * 13 + 3], simplifiedSpeed, PRECISION_NUMERICAL);
		}
	});

	it('computes the rotation drift from the curve derivatives', () => {
		const shape = makeShapeCache();
		const core = createCore(11);
		calculateKnotData(core, shape);

		for (let i = 0; i < core.ts.length; ++i) {
			const [dx, dy, dz] = curveDerivative(shape, core.ts[i]);
			const [ddx, ddy] = curveSecondDerivative(shape, core.ts[i]);
			const horizontalSquared = dx * dx + dy * dy;
			const determinant = dx * ddy - dy * ddx;
			const speed = vectorLength(dx, dy, dz);
			const expected = (dz / speed) * (determinant / horizontalSquared);
			closeTo(core.rotationDrifts[i], expected, PRECISION_NUMERICAL);
		}
	});
});

describe('integrateRotationDrifts', () => {
	function makeDriftCore(ts: number[], drifts: number[], includeEnd: boolean): KnotCore {
		const core = createCore(ts.length, includeEnd);
		core.ts.set(ts);
		core.rotationDrifts.set(drifts);
		return core;
	}

	it('integrates adjacent samples with the trapezoidal rule', () => {
		const core = makeDriftCore([0, 1, 2, 3], [2, 4, 6, 8], true);
		integrateRotationDrifts(core);

		closeTo(core.integratedDrifts[0], 0, PRECISION_EXACT);
		closeTo(core.integratedDrifts[1], 3, PRECISION_EXACT);
		closeTo(core.integratedDrifts[2], 8, PRECISION_EXACT);
		closeTo(core.integratedDrifts[3], 15, PRECISION_EXACT);
	});

	it('adds the wraparound interval for a half-open sample sequence', () => {
		const core = makeDriftCore([0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2], [1, 2, 3, 4], false);
		const thetaNet = integrateRotationDrifts(core);
		const expectedIntegral = (1.5 + 2.5 + 3.5) * (Math.PI / 2) + 2.5 * (Math.PI / 2);

		closeTo(core.integratedDrifts[3], (1.5 + 2.5 + 3.5) * (Math.PI / 2));
		closeTo(thetaNet, ((expectedIntegral % TAU) + TAU) % TAU);
	});

	it('does not add a wraparound interval when the endpoint is already included', () => {
		const core = makeDriftCore([0, Math.PI / 2, Math.PI, TAU], [1, 2, 3, 4], true);
		const thetaNet = integrateRotationDrifts(core);
		const expectedIntegral =
			0.5 * ((1 + 2) * (Math.PI / 2) + (2 + 3) * (Math.PI / 2) + (3 + 4) * Math.PI);

		closeTo(thetaNet, ((expectedIntegral % TAU) + TAU) % TAU);
	});

	it('normalizes negative and positive net rotations into [0, 2π)', () => {
		const positive = makeDriftCore([0, TAU], [0, 1], true);
		const negative = makeDriftCore([0, TAU], [0, -1], true);

		const positiveResult = integrateRotationDrifts(positive);
		const negativeResult = integrateRotationDrifts(negative);

		expect(positiveResult).toBeGreaterThanOrEqual(0);
		expect(positiveResult).toBeLessThan(TAU);
		expect(negativeResult).toBeGreaterThanOrEqual(0);
		expect(negativeResult).toBeLessThan(TAU);
		closeTo(positiveResult, Math.PI, PRECISION_EXACT);
		closeTo(negativeResult, Math.PI, PRECISION_EXACT);
	});
});

describe('assembleGeometrySamples', () => {
	function makeCalculatedData(tAmount = defaultTAmount, debugging = true) {
		const shape = makeShapeCache();
		const data = createKnotCalculationData(
			{ tAmount, uAmount: defaultUAmount, vAmount: defaultVAmount },
			[false, false, false],
			debugging
		);
		calculateKnotData(data.core, shape);
		const thetaNet = integrateRotationDrifts(data.core);
		return { shape, data, thetaNet };
	}

	function assembleAt(tAmount: number, uRange: Range, vRange: Range, debugging = false) {
		const { shape, data, thetaNet } = makeCalculatedData(tAmount, debugging);
		assembleGeometrySamples(shape, data, thetaNet, uRange, vRange);
		return { shape, data, thetaNet };
	}

	it('allocates the expected primary and debug buffers', () => {
		const tAmount = 7;
		const uAmount = 5;
		const vAmount = 3;
		const tuvAmount = tAmount * uAmount * vAmount;
		const data = createKnotCalculationData(
			{ tAmount, uAmount, vAmount },
			[false, false, false],
			true
		);
		expect(data.core.geometrySamples.localPositions).toHaveLength(3 * tuvAmount);
		expect(data.core.geometrySamples.globalPositions).toHaveLength(3 * tuvAmount);
		expect(data.core.geometrySamples.jacobians).toHaveLength(9 * tuvAmount);
		expect(data.debug?.alphas).toHaveLength(tAmount);
		expect(data.debug?.dAlphas).toHaveLength(tAmount);
		expect(data.debug?.rawFrame).toHaveLength(6 * tAmount);
		expect(data.debug?.derivativeRawFrame).toHaveLength(6 * tAmount);
		expect(data.debug?.frame).toHaveLength(6 * tAmount);
		expect(data.debug?.derivativeFrame).toHaveLength(6 * tAmount);
	});

	it('writes local coordinates in T-major, then U, then V order', () => {
		const { data } = assembleAt(5, { start: -0.4, stop: 1.2 }, { start: 0.2, stop: 0.8 });
		const { localPositions } = data.core.geometrySamples;
		const expectedUs = Array.from({ length: defaultUAmount }, (_, i) => 0.4 * i - 0.9);
		const expectedVs = Array.from({ length: defaultVAmount }, (_, i) => 0.2 * i);

		for (let t = 0; t < 5; ++t) {
			for (let u = 0; u < defaultUAmount; ++u) {
				for (let v = 0; v < defaultVAmount; ++v) {
					const index = 3 * ((t * defaultUAmount + u) * defaultVAmount + v);
					closeTo(localPositions[index], data.core.ts[t], PRECISION_EXACT);
					closeTo(localPositions[index + 1], expectedUs[u], PRECISION_EXACT);
					closeTo(localPositions[index + 2], expectedVs[v], PRECISION_EXACT);
				}
			}
		}
	});

	it('places v = 0 samples on the analytic centerline', () => {
		const { shape, data } = assembleAt(7, { start: 0, stop: TAU }, { start: 0, stop: 0 });
		const { globalPositions } = data.core.geometrySamples;

		for (let t = 0; t < 7; ++t) {
			const expected = curve(shape, data.core.ts[t]);
			const index = 3 * (t * defaultUAmount * defaultVAmount);
			for (let axis = 0; axis < 3; ++axis) {
				closeTo(globalPositions[index + axis], expected[axis], PRECISION_NUMERICAL);
			}
		}
	});

	it('writes unit, mutually orthogonal raw and corrected frame vectors', () => {
		const { data } = assembleAt(13, { start: -0.3, stop: 1.7 }, { start: 0.1, stop: 0.9 }, true);
		const debug = data.debug!;
		assertNonZeroBuffer(debug.rawFrame, 'rawFrame');
		assertNonZeroBuffer(debug.frame, 'frame');
		for (let i = 0; i < data.core.ts.length; ++i) {
			const base = 6 * i;
			for (const frame of [debug.rawFrame, debug.frame]) {
				const ux = frame[base];
				const uy = frame[base + 1];
				const uz = frame[base + 2];
				const vx = frame[base + 3];
				const vy = frame[base + 4];
				const vz = frame[base + 5];
				closeTo(vectorLength(ux, uy, uz), 1, PRECISION_NUMERICAL);
				closeTo(vectorLength(vx, vy, vz), 1, PRECISION_NUMERICAL);
				closeTo(dot(ux, uy, uz, vx, vy, vz), 0, PRECISION_NUMERICAL);
			}
		}
	});

	it('stores frame derivatives orthogonal to their frame vectors', () => {
		const { data } = assembleAt(
			defaultTAmount,
			{ start: -0.4, stop: 1.2 },
			{ start: 0.2, stop: 0.8 },
			true
		);
		const debug = data.debug!;
		assertNonZeroBuffer(debug.rawFrame, 'rawFrame');
		assertNonZeroBuffer(debug.derivativeRawFrame, 'derivativeRawFrame');
		assertNonZeroBuffer(debug.frame, 'frame');
		assertNonZeroBuffer(debug.derivativeFrame, 'derivativeFrame');

		for (let i = 0; i < data.core.ts.length; ++i) {
			const base = 6 * i;

			for (const [frame, derivative] of [
				[debug.rawFrame, debug.derivativeRawFrame],
				[debug.frame, debug.derivativeFrame]
			] as const) {
				const ux = frame[base];
				const uy = frame[base + 1];
				const uz = frame[base + 2];
				const vx = frame[base + 3];
				const vy = frame[base + 4];
				const vz = frame[base + 5];

				const dux = derivative[base];
				const duy = derivative[base + 1];
				const duz = derivative[base + 2];
				const dvx = derivative[base + 3];
				const dvy = derivative[base + 4];
				const dvz = derivative[base + 5];

				closeTo(dot(ux, uy, uz, dux, duy, duz), 0);
				closeTo(dot(vx, vy, vz, dvx, dvy, dvz), 0);
				closeTo(dot(dux, duy, duz, vx, vy, vz) + dot(ux, uy, uz, dvx, dvy, dvz), 0);
			}
		}
	});

	it('stores corrected frame as a rotation of the raw frame', () => {
		const { data } = assembleAt(
			defaultTAmount,
			{ start: -0.4, stop: 1.2 },
			{ start: 0.2, stop: 0.8 },
			true
		);
		const debug = data.debug!;
		assertNonZeroBuffer(debug.rawFrame, 'rawFrame');
		assertNonZeroBuffer(debug.derivativeRawFrame, 'derivativeRawFrame');
		assertNonZeroBuffer(debug.frame, 'frame');
		assertNonZeroBuffer(debug.derivativeFrame, 'derivativeFrame');

		for (let i = 0; i < data.core.ts.length; ++i) {
			const base = 6 * i;

			const alpha = debug.alphas[i];
			const dAlpha = debug.dAlphas[i];
			const sinAlpha = Math.sin(alpha);
			const cosAlpha = Math.cos(alpha);

			const u0x = debug.rawFrame[base];
			const u0y = debug.rawFrame[base + 1];
			const u0z = debug.rawFrame[base + 2];
			const v0x = debug.rawFrame[base + 3];
			const v0y = debug.rawFrame[base + 4];
			const v0z = debug.rawFrame[base + 5];

			const du0x = debug.derivativeRawFrame[base];
			const du0y = debug.derivativeRawFrame[base + 1];
			const du0z = debug.derivativeRawFrame[base + 2];
			const dv0x = debug.derivativeRawFrame[base + 3];
			const dv0y = debug.derivativeRawFrame[base + 4];
			const dv0z = debug.derivativeRawFrame[base + 5];

			const ux = debug.frame[base];
			const uy = debug.frame[base + 1];
			const uz = debug.frame[base + 2];
			const vx = debug.frame[base + 3];
			const vy = debug.frame[base + 4];
			const vz = debug.frame[base + 5];

			const dux = debug.derivativeFrame[base];
			const duy = debug.derivativeFrame[base + 1];
			const duz = debug.derivativeFrame[base + 2];
			const dvx = debug.derivativeFrame[base + 3];
			const dvy = debug.derivativeFrame[base + 4];
			const dvz = debug.derivativeFrame[base + 5];

			// Rotation relationships.
			closeTo(dot(ux, uy, uz, u0x, u0y, u0z), cosAlpha);
			closeTo(dot(ux, uy, uz, v0x, v0y, v0z), sinAlpha);
			closeTo(dot(vx, vy, vz, u0x, u0y, u0z), -sinAlpha);
			closeTo(dot(vx, vy, vz, v0x, v0y, v0z), cosAlpha);

			// Derivatives of the rotation relationships.
			closeTo(
				dot(du0x, du0y, du0z, ux, uy, uz) + dot(u0x, u0y, u0z, dux, duy, duz),
				-dAlpha * sinAlpha
			);
			closeTo(
				dot(dv0x, dv0y, dv0z, ux, uy, uz) + dot(v0x, v0y, v0z, dux, duy, duz),
				dAlpha * cosAlpha
			);
			closeTo(
				dot(du0x, du0y, du0z, vx, vy, vz) + dot(u0x, u0y, u0z, dvx, dvy, dvz),
				-dAlpha * cosAlpha
			);
			closeTo(
				dot(dv0x, dv0y, dv0z, vx, vy, vz) + dot(v0x, v0y, v0z, dvx, dvy, dvz),
				-dAlpha * sinAlpha
			);
		}
	});

	it('computes Jacobian columns with the expected geometric properties', () => {
		const uRange = { start: -0.8, stop: 1.1 };
		const vRange = { start: 0, stop: 1 };
		const { data } = assembleAt(defaultTAmount, uRange, vRange, true);

		const { jacobians } = data.core.geometrySamples;
		const { us, vs } = data.core;
		const debug = data.debug!;
		assertNonZeroBuffer(debug.frame, 'frame');

		for (let i = 0; i < defaultTAmount; ++i) {
			for (let j = 0; j < defaultUAmount; ++j) {
				for (let k = 0; k < defaultVAmount; ++k) {
					const index = (i * defaultUAmount + j) * defaultVAmount + k;
					const base = 9 * index;

					const u = us[j];
					const v = vs[k];

					const phiUx = jacobians[base + 3];
					const phiUy = jacobians[base + 4];
					const phiUz = jacobians[base + 5];

					const phiVx = jacobians[base + 6];
					const phiVy = jacobians[base + 7];
					const phiVz = jacobians[base + 8];

					const sinU = Math.sin(u);
					const cosU = Math.cos(u);

					closeTo(vectorLength(phiVx, phiVy, phiVz), 1);

					closeTo(vectorLength(phiUx, phiUy, phiUz), Math.abs(v));

					closeTo(dot(phiUx, phiUy, phiUz, phiVx, phiVy, phiVz), 0);

					// The columns must also point in the directions defined by the frame.
					const frameBase = 6 * i;
					const ux = debug.frame[frameBase];
					const uy = debug.frame[frameBase + 1];
					const uz = debug.frame[frameBase + 2];
					const vx = debug.frame[frameBase + 3];
					const vy = debug.frame[frameBase + 4];
					const vz = debug.frame[frameBase + 5];

					closeTo(
						dot(
							phiVx,
							phiVy,
							phiVz,
							sinU * vx + cosU * ux,
							sinU * vy + cosU * uy,
							sinU * vz + cosU * uz
						),
						1
					);

					closeTo(
						dot(
							phiUx,
							phiUy,
							phiUz,
							cosU * vx - sinU * ux,
							cosU * vy - sinU * uy,
							cosU * vz - sinU * uz
						),
						v
					);
				}
			}
		}
	});

	it('produces identical primary geometry with debugging enabled or disabled', () => {
		const args = {
			uRange: { start: -0.5, stop: 1.3 },
			vRange: { start: 0.2, stop: 0.8 }
		};
		const withoutDebug = assembleAt(11, args.uRange, args.vRange, false);
		const withDebug = assembleAt(11, args.uRange, args.vRange, true);

		expect(withDebug.data.debug).toBeDefined();
		expect(withoutDebug.data.debug).toBeUndefined();
		for (const key of ['localPositions', 'globalPositions', 'jacobians'] as const) {
			expect(Array.from(withDebug.data.core.geometrySamples[key])).toEqual(
				Array.from(withoutDebug.data.core.geometrySamples[key])
			);
		}
	});
});
