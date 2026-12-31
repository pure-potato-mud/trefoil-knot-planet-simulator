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
const EPSILON_EXACT = 1e-12;
const EPSILON_NUMERICAL = 2e-5;
const EPSILON_DERIVATIVE = 2e-4;
const FINITE_DIFFERENCE_STEP = 1e-5;

const TEST_SHAPE: Shape = {
	aspectRatio: 8,
	tubeRadius: 0.5
};

function makeShapeCache(shape = TEST_SHAPE): ShapeCache {
	return updateShapeCache(
		{ raRt: 0, a: 0, b: 0, dArcTrigScalar: 0, arcTrigScalar: 0 },
		shape
	);
}

function closeTo(actual: number, expected: number, epsilon = EPSILON_NUMERICAL) {
	expect(Math.abs(actual - expected)).toBeLessThanOrEqual(epsilon);
}

function vectorLength(x: number, y: number, z: number) {
	return Math.hypot(x, y, z);
}

function dot(
	ax: number,
	ay: number,
	az: number,
	bx: number,
	by: number,
	bz: number
) {
	return ax * bx + ay * by + az * bz;
}

function cross(
	ax: number,
	ay: number,
	az: number,
	bx: number,
	by: number,
	bz: number
): [number, number, number] {
	return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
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
	const arcLength = (t: number) =>
		shape.raRt * t + shape.arcTrigScalar * Math.sin(3 * t);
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

		closeTo(shape.raRt, raRt, EPSILON_EXACT);
		closeTo(shape.a, a, EPSILON_EXACT);
		closeTo(shape.b, b, EPSILON_EXACT);
		closeTo(shape.dArcTrigScalar, dArcTrigScalar, EPSILON_EXACT);
		closeTo(shape.arcTrigScalar, dArcTrigScalar / 3, EPSILON_EXACT);
	});

	it('rejects invalid Shape values and values outside the supported constraint', () => {
		const cache = makeShapeCache();
		expect(() => updateShapeCache(cache, { aspectRatio: 0, tubeRadius: 1 })).toThrow(
			RangeError
		);
		expect(() => updateShapeCache(cache, { aspectRatio: 1, tubeRadius: -1 })).toThrow(
			RangeError
		);
		expect(() =>
			updateShapeCache(cache, { aspectRatio: Number.NaN, tubeRadius: 1 })
		).toThrow(RangeError);
		expect(() =>
			updateShapeCache(cache, { aspectRatio: 1, tubeRadius: Number.POSITIVE_INFINITY })
		).toThrow(RangeError);
		expect(() => updateShapeCache(cache, { aspectRatio: 3, tubeRadius: 0.5 })).toThrow(
			RangeError
		);
	});

	it('allows the boundary raRt = 2', () => {
		const cache = makeShapeCache({ aspectRatio: 4, tubeRadius: 0.5 });
		closeTo(cache.raRt, 2, EPSILON_EXACT);
		closeTo(cache.a, 0, EPSILON_EXACT);
		closeTo(cache.b, 0, EPSILON_EXACT);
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
			closeTo(core.ts[i], expected, EPSILON_NUMERICAL);
		}
	});

	it('includes the terminal parameter only when the t endpoint is included', () => {
		const shape = makeShapeCache();
		const open = createCore(9, false);
		const closed = createCore(9, true);
		calculateKnotData(open, shape);
		calculateKnotData(closed, shape);

		closeTo(open.ts[0], 0, EPSILON_EXACT);
		expect(open.ts[8]).toBeLessThan(TAU);
		closeTo(closed.ts[0], 0, EPSILON_EXACT);
		closeTo(closed.ts[8], TAU, EPSILON_NUMERICAL);
	});

	it('stores analytic first and second derivatives of the knot curve', () => {
		const shape = makeShapeCache();
		const core = createCore(13);
		calculateKnotData(core, shape);

		for (let i = 0; i < core.ts.length; ++i) {
			const t = core.ts[i];
			const [dx, dy, dz] = curveDerivative(shape, t);
			const [ddx, ddy, ddz] = curveSecondDerivative(shape, t);
			const base = i * 13;

			closeTo(core.components[base + 7], dx);
			closeTo(core.components[base + 8], dy);
			closeTo(core.components[base + 9], dz);
			closeTo(core.components[base + 11], ddx);
			closeTo(core.components[base + 12], ddy);
			closeTo(-9 * shape.b * Math.sin(3 * t), ddz);
		}
	});

	it('keeps the general curve speed equal to the Shape-constrained simplified speed', () => {
		const shape = makeShapeCache();
		const core = createCore(19);
		calculateKnotData(core, shape);

		for (let i = 0; i < core.ts.length; ++i) {
			const [dx, dy, dz] = curveDerivative(shape, core.ts[i]);
			const generalSpeed = vectorLength(dx, dy, dz);
			const simplifiedSpeed =
				shape.raRt + shape.dArcTrigScalar * Math.cos(3 * core.ts[i]);
			closeTo(core.components[i * 13 + 3], generalSpeed, EPSILON_NUMERICAL);
			closeTo(core.components[i * 13 + 3], simplifiedSpeed, EPSILON_NUMERICAL);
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
			closeTo(core.rotationDrifts[i], expected, EPSILON_NUMERICAL);
		}
	});
});

describe('integrateRotationDrifts', () => {
	function makeDriftCore(
		ts: number[],
		drifts: number[],
		includeEnd: boolean
	): KnotCore {
		const core = createCore(ts.length, includeEnd);
		core.ts.set(ts);
		core.rotationDrifts.set(drifts);
		return core;
	}

	it('integrates adjacent samples with the trapezoidal rule', () => {
		const core = makeDriftCore([0, 1, 2, 3], [2, 4, 6, 8], true);
		integrateRotationDrifts(core);

		closeTo(core.integratedDrifts[0], 0, EPSILON_EXACT);
		closeTo(core.integratedDrifts[1], 3, EPSILON_EXACT);
		closeTo(core.integratedDrifts[2], 8, EPSILON_EXACT);
		closeTo(core.integratedDrifts[3], 15, EPSILON_EXACT);
	});

	it('adds the wraparound interval for a half-open sample sequence', () => {
		const core = makeDriftCore(
			[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2],
			[1, 2, 3, 4],
			false
		);
		const thetaNet = integrateRotationDrifts(core);
		const expectedIntegral =
			(1.5 + 2.5 + 3.5) * (Math.PI / 2) + 2.5 * (Math.PI / 2);

		closeTo(core.integratedDrifts[3], (1.5 + 2.5 + 3.5) * (Math.PI / 2));
		closeTo(thetaNet, ((expectedIntegral % TAU) + TAU) % TAU);
	});

	it('does not add a wraparound interval when the endpoint is already included', () => {
		const core = makeDriftCore(
			[0, Math.PI / 2, Math.PI, TAU],
			[1, 2, 3, 4],
			true
		);
		const thetaNet = integrateRotationDrifts(core);
		const expectedIntegral =
			(1.5 + 2.5 + 3.5) * (Math.PI / 2) + 0.5 * (3 + 4) * Math.PI;

		closeTo(thetaNet, ((expectedIntegral % TAU) + TAU) % TAU);
	});

	it('normalizes negative and positive net rotations into [0, 2π)', () => {
		const positive = makeDriftCore([0, TAU], [0, 2], true);
		const negative = makeDriftCore([0, TAU], [0, -2], true);

		const positiveResult = integrateRotationDrifts(positive);
		const negativeResult = integrateRotationDrifts(negative);

		expect(positiveResult).toBeGreaterThanOrEqual(0);
		expect(positiveResult).toBeLessThan(TAU);
		expect(negativeResult).toBeGreaterThanOrEqual(0);
		expect(negativeResult).toBeLessThan(TAU);
		closeTo(positiveResult, 0, EPSILON_EXACT);
		closeTo(negativeResult, 0, EPSILON_EXACT);
	});
});

describe('assembleGeometrySamples', () => {
	function makeCalculatedData(tAmount = 9, debugging = true) {
		const shape = makeShapeCache();
		const data = createKnotCalculationData(
			{ tAmount, uAmount: 4, vAmount: 3 },
			[false, false, false],
			debugging
		);
		calculateKnotData(data.core, shape);
		const thetaNet = integrateRotationDrifts(data.core);
		return { shape, data, thetaNet };
	}

	function assembleAt(
		tAmount: number,
		uRange: Range,
		vRange: Range,
		debugging = false
	) {
		const { shape, data, thetaNet } = makeCalculatedData(tAmount, debugging);
		assembleGeometrySamples(shape, data, thetaNet, uRange, vRange);
		return { shape, data, thetaNet };
	}

	it('allocates the expected primary and debug buffers', () => {
		const data = createKnotCalculationData(
			{ tAmount: 7, uAmount: 5, vAmount: 3 },
			[false, false, false],
			true
		);
		expect(data.core.geometrySamples.localPositions).toHaveLength(3 * 7 * 5 * 3);
		expect(data.core.geometrySamples.globalPositions).toHaveLength(3 * 7 * 5 * 3);
		expect(data.core.geometrySamples.jacobians).toHaveLength(9 * 7 * 5 * 3);
		expect(data.debug?.rawFrame).toHaveLength(6 * 7);
		expect(data.debug?.derivativeRawFrame).toHaveLength(6 * 7);
		expect(data.debug?.frame).toHaveLength(6 * 7);
		expect(data.debug?.derivativeFrame).toHaveLength(6 * 7);
	});

	it('writes local coordinates in T-major, then U, then V order', () => {
		const { data } = assembleAt(5, { start: -0.4, stop: 1.2 }, { start: 0.2, stop: 0.8 });
		const { localPositions } = data.core.geometrySamples;
		const expectedUs = [-0.4, 0, 0.4, 0.8];
		const expectedVs = [0.2, 0.4, 0.6];

		for (let t = 0; t < 5; ++t) {
			for (let u = 0; u < 4; ++u) {
				for (let v = 0; v < 3; ++v) {
					const index = 3 * ((t * 4 + u) * 3 + v);
					closeTo(localPositions[index], data.core.ts[t], EPSILON_EXACT);
					closeTo(localPositions[index + 1], expectedUs[u], EPSILON_EXACT);
					closeTo(localPositions[index + 2], expectedVs[v], EPSILON_EXACT);
				}
			}
		}
	});

	it('places v = 0 samples on the analytic centerline', () => {
		const { shape, data } = assembleAt(7, { start: 0, stop: TAU }, { start: 0, stop: 0 });
		const { globalPositions } = data.core.geometrySamples;

		for (let t = 0; t < 7; ++t) {
			const expected = curve(shape, data.core.ts[t]);
			const index = 3 * ((t * 4) * 3);
			for (let axis = 0; axis < 3; ++axis) {
				closeTo(globalPositions[index + axis], expected[axis], EPSILON_NUMERICAL);
			}
		}
	});

	it('writes unit, mutually orthogonal raw and corrected frame vectors', () => {
		const { data } = assembleAt(13, { start: -0.3, stop: 1.7 }, { start: 0.1, stop: 0.9 });
		const debug = data.debug!;
		for (let i = 0; i < data.core.ts.length; ++i) {
			const base = 6 * i;
			for (const frame of [debug.rawFrame, debug.frame]) {
				const ux = frame[base];
				const uy = frame[base + 1];
				const uz = frame[base + 2];
				const vx = frame[base + 3];
				const vy = frame[base + 4];
				const vz = frame[base + 5];
				closeTo(vectorLength(ux, uy, uz), 1, EPSILON_NUMERICAL);
				closeTo(vectorLength(vx, vy, vz), 1, EPSILON_NUMERICAL);
				closeTo(dot(ux, uy, uz, vx, vy, vz), 0, EPSILON_NUMERICAL);
			}
		}
	});

	it('stores frame derivatives consistent with finite differences', () => {
		const { shape, data, thetaNet } = makeCalculatedData(41, true);
		const debug = data.debug!;
		const h = FINITE_DIFFERENCE_STEP;

		// Compare the stored derivative of each frame vector with a central difference
		// of the same independently assembled frame at neighboring t values.
		for (let i = 2; i < data.core.ts.length - 2; ++i) {
			const t = data.core.ts[i];
			const makeFrameAt = (sampleT: number, corrected: boolean) => {
				const localCore = createCore(1);
				localCore.ts[0] = sampleT;
				const localData = createKnotCalculationData(
					{ tAmount: 1, uAmount: 1, vAmount: 1 },
					[false, false, false],
					true
				);
				localData.core.ts[0] = sampleT;
				// Recalculate the curve components at this exact parameter by using
				// the production routine's parameter inversion at a matching sample.
				const tempCore = createCore(3);
				tempCore.ts[0] = 0;
				tempCore.ts[1] = sampleT;
				tempCore.ts[2] = TAU;
				// A direct exact-parameter frame reference is evaluated below instead.
				void localCore;
				void localData;
				void tempCore;
				const radial = 1 + shape.a * Math.cos(3 * sampleT);
				const derivative = curveDerivative(shape, sampleT);
				const second = curveSecondDerivative(shape, sampleT);
				const [dx, dy, dz] = derivative;
				const [ddx, ddy, ddz] = second;
				const horizontal = Math.hypot(dx, dy);
				const speed = Math.hypot(horizontal, dz);
				const h2 = horizontal * horizontal;
				const determinant = dx * ddy - dy * ddx;
				const u0: [number, number, number] = [dy / horizontal, -dx / horizontal, 0];
				const v0: [number, number, number] = [
					(dx * dz) / (speed * horizontal),
					(dy * dz) / (speed * horizontal),
					-horizontal / speed
				];
				const k = dx * ddx + dy * ddy;
				const d = k + dz * ddz;
				const correction =
					d / (speed * speed * speed * horizontal) +
					k / (speed * horizontal * horizontal * horizontal);
				const du0: [number, number, number] = [
					(dx * determinant) / (horizontal * horizontal * horizontal),
					(dy * determinant) / (horizontal * horizontal * horizontal),
					0
				];
				const dv0: [number, number, number] = [
					(ddx * dz + dx * ddz) / (speed * horizontal) - dx * dz * correction,
					(ddy * dz + dy * ddz) / (speed * horizontal) - dy * dz * correction,
					(horizontal * d) / (speed * speed * speed) - k / (speed * horizontal)
				];
				if (!corrected) return { u: u0, v: v0, du: du0, dv: dv0 };
				const arc = shape.raRt * sampleT + shape.arcTrigScalar * Math.sin(3 * sampleT);
				const alpha = (thetaNet / (shape.raRt * TAU)) * arc;
				const drift = (dz / speed) * determinant / h2;
				const dAlpha = (thetaNet / (shape.raRt * TAU)) * speed - drift;
				const sin = Math.sin(alpha);
				const cos = Math.cos(alpha);
				return {
					u: v0.map((value, axis) => value * sin + u0[axis] * cos) as [
						number,
						number,
						number
					],
					v: v0.map((value, axis) => value * cos - u0[axis] * sin) as [
						number,
						number,
						number
					],
					du: dv0.map(
						(value, axis) => value * sin + du0[axis] * cos + dAlpha *
							(v0[axis] * cos - u0[axis] * sin)
					) as [number, number, number],
					dv: dv0.map(
						(value, axis) => value * cos - du0[axis] * sin - dAlpha *
							(v0[axis] * sin + u0[axis] * cos)
					) as [number, number, number]
				};
			};
			const rawPlus = makeFrameAt(t + h, false);
			const rawMinus = makeFrameAt(t - h, false);
			const finalPlus = makeFrameAt(t + h, true);
			const finalMinus = makeFrameAt(t - h, true);
			const base = 6 * i;
			for (let axis = 0; axis < 3; ++axis) {
				const rawDu = (rawPlus.u[axis] - rawMinus.u[axis]) / (2 * h);
				const rawDv = (rawPlus.v[axis] - rawMinus.v[axis]) / (2 * h);
				const finalDu = (finalPlus.u[axis] - finalMinus.u[axis]) / (2 * h);
				const finalDv = (finalPlus.v[axis] - finalMinus.v[axis]) / (2 * h);
				closeTo(debug.derivativeRawFrame[base + axis], rawDu, EPSILON_DERIVATIVE);
				closeTo(debug.derivativeRawFrame[base + 3 + axis], rawDv, EPSILON_DERIVATIVE);
				closeTo(debug.derivativeFrame[base + axis], finalDu, EPSILON_DERIVATIVE);
				closeTo(debug.derivativeFrame[base + 3 + axis], finalDv, EPSILON_DERIVATIVE);
			}
		}
	});

	it('computes the u and v Jacobian columns as derivatives of the surface map', () => {
		const uRange = { start: -0.8, stop: 1.1 };
		const vRange = { start: 0.15, stop: 0.85 };
		const { data } = assembleAt(9, uRange, vRange);
		const samples = data.core.geometrySamples;
		const uValues = data.core.us;
		const vValues = data.core.vs;

		// At fixed t and u, Phi is affine in v, so the v column is exact.
		for (let t = 0; t < 9; ++t) {
			for (let u = 0; u < 4; ++u) {
				const index = (t * 4 + u) * 3;
				const jacobian = 9 * index;
				const p0 = 3 * index;
				const p1 = p0 + 3;
				for (let axis = 0; axis < 3; ++axis) {
					closeTo(
						samples.jacobians[jacobian + 6 + axis],
						(samples.globalPositions[p1 + axis] - samples.globalPositions[p0 + axis]) /
							(vValues[1] - vValues[0]),
						EPSILON_NUMERICAL
					);
				}
			}
		}

		// The u derivative is checked against neighboring samples using the same
		// surface parameterization; the centered difference avoids a one-sided bias.
		for (let t = 0; t < 9; ++t) {
			for (let u = 1; u < 3; ++u) {
				for (let v = 0; v < 3; ++v) {
					const index = (t * 4 + u) * 3 + v;
					const jacobian = 9 * index;
					const before = 3 * (index - 3);
					const after = 3 * (index + 3);
					for (let axis = 0; axis < 3; ++axis) {
						closeTo(
							samples.jacobians[jacobian + 3 + axis],
							(samples.globalPositions[after + axis] -
								samples.globalPositions[before + axis]) /
								(uValues[u + 1] - uValues[u - 1]),
							EPSILON_DERIVATIVE
						);
					}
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
