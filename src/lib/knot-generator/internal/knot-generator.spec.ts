import { describe, expect, it } from 'vitest';
import {
	Shape,
	calculateKnotData,
	integrateRotationDrifts,
	assembleGeometrySamples,
	createKnotCalculationData,
	SampleAmounts
} from './knot-generator';

const TAU = 2 * Math.PI;

const TEST_ASPECT_RATIO = 9;
const TEST_TUBE_RADIUS = 0.25;
const TEST_SHAPE = new Shape(TEST_ASPECT_RATIO, TEST_TUBE_RADIUS);

const DEFAULT_SAMPLE_AMOUNTS = new SampleAmounts(60, 12, 5);
const DEFAULT_CONFIG = {
	sampleAmounts: DEFAULT_SAMPLE_AMOUNTS,
	uSampleRange: {
		start: 0,
		stop: TAU
	},
	vSampleRange: {
		start: 0.2,
		stop: 1
	}
};

const TEST_KNOT_CALCULATE_DATA = createKnotCalculationData(DEFAULT_SAMPLE_AMOUNTS);
const TEST_KNOT_DATA = calculateKnotData(TEST_KNOT_CALCULATE_DATA, TEST_SHAPE);
const TEST_INTERGRATED_ROTATION_DRIFTS = integrateRotationDrifts(TEST_KNOT_CALCULATE_DATA);

function arcLengthAt(t: number, shape: Shape): number {
	return (shape.dArcTrigScalar / 3) * Math.sin(3 * t) + shape.raRt * t;
}

function coreVelocityAt(t: number, shape: Shape): [number, number, number] {
	const { a, b } = shape;

	const sin2t = Math.sin(2 * t);
	const cos2t = Math.cos(2 * t);
	const sin3t = Math.sin(3 * t);
	const cos3t = Math.cos(3 * t);

	const radial = 1 + a * cos3t;
	const velTangential = 2 * radial;
	const velRadial = 3 * a * sin3t;

	return [
		-velTangential * sin2t - velRadial * cos2t,
		velTangential * cos2t - velRadial * sin2t,
		3 * b * cos3t
	];
}

function dot3(a: ArrayLike<number>, b: ArrayLike<number>): number {
	return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: ArrayLike<number>, b: ArrayLike<number>): [number, number, number] {
	return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function norm3(a: ArrayLike<number>): number {
	return Math.sqrt(dot3(a, a));
}

function getSampleIndex(i: number, j: number, k: number, uAmount: number, vAmount: number): number {
	return (i * uAmount + j) * vAmount + k;
}

function getPosition(positions: Float64Array, sampleIndex: number): [number, number, number] {
	const base = 3 * sampleIndex;

	return [positions[base], positions[base + 1], positions[base + 2]];
}

function getJacobianColumn(
	jacobians: Float64Array,
	sampleIndex: number,
	column: number
): [number, number, number] {
	const base = 9 * sampleIndex + 3 * column;

	return [jacobians[base], jacobians[base + 1], jacobians[base + 2]];
}

function expectVectorClose(
	actual: ArrayLike<number>,
	expected: ArrayLike<number>,
	tolerance: number,
	label = 'vector'
): void {
	for (let i = 0; i < 3; ++i) {
		expect(
			Math.abs(actual[i] - expected[i]),
			`${label}[${i}]: actual=${actual[i]}, expected=${expected[i]}`
		).toBeLessThanOrEqual(tolerance);
	}
}

function expectFiniteArray(values: Float64Array): void {
	for (const value of values) {
		expect(Number.isFinite(value)).toBe(true);
	}
}

describe('Shape', () => {
	it('accepts valid shape parameters', () => {
		const shape = new Shape(3, 1);

		expect(shape.raRt).toBe(3);
		expect(Number.isFinite(shape.a)).toBe(true);
		expect(Number.isFinite(shape.b)).toBe(true);
		expect(Number.isFinite(shape.dArcTrigScalar)).toBe(true);
	});

	it('rejects non-finite arguments', () => {
		expect(() => new Shape(NaN, 2)).toThrow(RangeError);
		expect(() => new Shape(-NaN, 2)).toThrow(RangeError);
		expect(() => new Shape(Infinity, 2)).toThrow(RangeError);
		expect(() => new Shape(-Infinity, 2)).toThrow(RangeError);
		expect(() => new Shape(2, NaN)).toThrow(RangeError);
		expect(() => new Shape(2, -NaN)).toThrow(RangeError);
		expect(() => new Shape(2, Infinity)).toThrow(RangeError);
		expect(() => new Shape(2, -Infinity)).toThrow(RangeError);
	});

	it('rejects non-positive aspect ratios', () => {
		expect(() => new Shape(0, 1)).toThrow(RangeError);
		expect(() => new Shape(-1, 1)).toThrow(RangeError);
	});

	it('rejects negative tube radii', () => {
		expect(() => new Shape(3, -1)).toThrow(RangeError);
	});

	it('rejects parameters whose product is below 2', () => {
		expect(() => new Shape(1, 1)).toThrow(RangeError);
	});
});

describe('arc length', () => {
	it('matches the simplified speed formula with the general derivative', () => {
		const { a, b, raRt, dArcTrigScalar } = TEST_SHAPE;

		for (let i = 0; i <= 100; ++i) {
			const t = (TAU * i) / 100;

			const sin2t = Math.sin(2 * t);
			const cos2t = Math.cos(2 * t);
			const sin3t = Math.sin(3 * t);
			const cos3t = Math.cos(3 * t);

			const radial = 1 + a * cos3t;
			const velTangential = 2 * radial;
			const velRadial = 3 * a * sin3t;

			const dx = -velTangential * sin2t - velRadial * cos2t;
			const dy = velTangential * cos2t - velRadial * sin2t;
			const dz = 3 * b * cos3t;

			const generalSpeed = Math.sqrt(dx * dx + dy * dy + dz * dz);

			const simplifiedSpeed = raRt + dArcTrigScalar * cos3t;

			expect(simplifiedSpeed).toBeGreaterThan(0);
			expect(simplifiedSpeed).toBeCloseTo(generalSpeed, 11);
		}
	});

	it('has an arc length function whose derivative matches the speed', () => {
		const { dArcTrigScalar, raRt } = TEST_SHAPE;
		const epsilon = 1e-6;

		for (let i = 0; i <= 20; ++i) {
			const t = (TAU * i) / 20;

			const numericalDerivative =
				(arcLengthAt(t + epsilon, TEST_SHAPE) - arcLengthAt(t - epsilon, TEST_SHAPE)) /
				(2 * epsilon);

			const analyticalDerivative = raRt + dArcTrigScalar * Math.cos(3 * t);

			expect(numericalDerivative).toBeCloseTo(analyticalDerivative, 7);
		}
	});

	it('generates approximately equal-arc-length t samples', () => {
		const { ts } = TEST_KNOT_DATA;
		const { tAmount } = DEFAULT_CONFIG.sampleAmounts;

		const targetArcStep = arcLengthAt(TAU, TEST_SHAPE) / tAmount;

		for (let i = 0; i < tAmount; ++i) {
			expect(arcLengthAt(ts[i], TEST_SHAPE)).toBeCloseTo(i * targetArcStep, 8);
		}
	});

	it('generates monotonically increasing t samples', () => {
		const { ts } = TEST_KNOT_DATA;

		for (let i = 1; i < ts.length; ++i) {
			expect(ts[i]).toBeGreaterThan(ts[i - 1]);
		}

		expect(ts[ts.length - 1]).toBeLessThan(TAU);
	});
});

describe('three-fold sampling symmetry', () => {
	it('repeats the t sampling pattern after one third of the samples', () => {
		const sampleAmounts = new SampleAmounts(60, 12, 5);
		const config = {
			...DEFAULT_CONFIG,
			sampleAmounts
		};
		const buffer = createKnotCalculationData(sampleAmounts);

		calculateKnotData(TEST_KNOT_DATA, TEST_SHAPE);
		integrateRotationDrifts(TEST_KNOT_DATA);
		const { ts } = calculateKnotData(buffer, TEST_SHAPE);
		const { tAmount } = config.sampleAmounts;

		expect(tAmount % 3).toBe(0);

		const tAmountThird = tAmount / 3;
		for (let i = 0; i < tAmountThird; ++i) {
			const firstT = ts[i];
			const secondT = ts[i + tAmountThird];

			expect(secondT - firstT).toBeCloseTo(TAU / 3, 9);
		}
	});
});

describe('drift integration', () => {
	it('integrates constant rotation drift', () => {
		const drift = 0.25;

		const { ts, rotationDrifts } = TEST_KNOT_DATA;
		const len = ts.length;

		for (let i = 0; i < len; ++i) {
			ts[i] = (TAU * i) / len;
			rotationDrifts[i] = drift;
		}

		const result = integrateRotationDrifts(TEST_KNOT_DATA);

		for (let i = 0; i < len; ++i) {
			expect(TEST_KNOT_DATA.integratedDrifts[i]).toBeCloseTo(drift * ts[i], 11);
		}

		expect(result).toBeCloseTo(drift * TAU, 11);
	});

	it('normalizes the net rotation into [0, TAU)', () => {
		const { ts, rotationDrifts } = TEST_KNOT_DATA;
		const count = ts.length;

		for (let i = 0; i < count; ++i) {
			ts[i] = (TAU * i) / count;
		}

		for (const drift of [-0.25, 1.25, -1.25]) {
			rotationDrifts.fill(drift);
			const result = integrateRotationDrifts(TEST_KNOT_DATA);

			expect(result).toBeCloseTo((((drift * TAU) % TAU) + TAU) % TAU, 11);

			expect(result).toBeGreaterThanOrEqual(0);
			expect(result).toBeLessThan(TAU);
		}
	});
});

describe('geometry samples', () => {
	it('returns arrays with the expected lengths', () => {
		calculateKnotData(TEST_KNOT_DATA, TEST_SHAPE);
		integrateRotationDrifts(TEST_KNOT_DATA);
		const result = assembleGeometrySamples(
			TEST_SHAPE,
			TEST_KNOT_DATA,
			TEST_INTERGRATED_ROTATION_DRIFTS,
			DEFAULT_CONFIG.uSampleRange,
			DEFAULT_CONFIG.vSampleRange
		);

		const { tAmount, uAmount, vAmount } = DEFAULT_CONFIG.sampleAmounts;
		const sampleCount = tAmount * uAmount * vAmount;

		expect(result.localPositions.length).toBe(3 * sampleCount);
		expect(result.globalPositions.length).toBe(3 * sampleCount);
		expect(result.jacobians.length).toBe(9 * sampleCount);
	});

	it('returns only finite values', () => {
		calculateKnotData(TEST_KNOT_DATA, TEST_SHAPE);
		integrateRotationDrifts(TEST_KNOT_DATA);
		const result = assembleGeometrySamples(
			TEST_SHAPE,
			TEST_KNOT_DATA,
			TEST_INTERGRATED_ROTATION_DRIFTS,
			DEFAULT_CONFIG.uSampleRange,
			DEFAULT_CONFIG.vSampleRange
		);

		expectFiniteArray(result.localPositions);
		expectFiniteArray(result.globalPositions);
		expectFiniteArray(result.jacobians);
	});

	it('has the expected cross-section derivative magnitudes', () => {
		calculateKnotData(TEST_KNOT_DATA, TEST_SHAPE);
		integrateRotationDrifts(TEST_KNOT_DATA);
		const result = assembleGeometrySamples(
			TEST_SHAPE,
			TEST_KNOT_DATA,
			TEST_INTERGRATED_ROTATION_DRIFTS,
			DEFAULT_CONFIG.uSampleRange,
			DEFAULT_CONFIG.vSampleRange
		);

		const { tAmount, uAmount, vAmount } = DEFAULT_CONFIG.sampleAmounts;

		for (let i = 0; i < tAmount; i += 9) {
			for (let j = 0; j < uAmount; j += 4) {
				for (let k = 0; k < vAmount; ++k) {
					const sampleIndex = getSampleIndex(i, j, k, uAmount, vAmount);
					const v = result.localPositions[3 * sampleIndex + 2];

					const phiU = getJacobianColumn(result.jacobians, sampleIndex, 1);
					const phiV = getJacobianColumn(result.jacobians, sampleIndex, 2);

					expect(norm3(phiU)).toBeCloseTo(v, 10);
					expect(norm3(phiV)).toBeCloseTo(1, 10);
					expect(dot3(phiU, phiV)).toBeCloseTo(0, 10);
				}
			}
		}
	});

	it('matches the Jacobian columns against finite differences', () => {
		const sampleAmounts = new SampleAmounts(360, 36, 24);
		const config = {
			sampleAmounts,
			uSampleRange: {
				start: 0,
				stop: TAU
			},
			vSampleRange: {
				start: 0.1,
				stop: 1
			}
		};
		const knotData = createKnotCalculationData(sampleAmounts);
		const coreCurveData = calculateKnotData(knotData, TEST_SHAPE);
		const integratedRotationDrifts = integrateRotationDrifts(knotData);

		const result = assembleGeometrySamples(
			TEST_SHAPE,
			coreCurveData,
			integratedRotationDrifts,
			DEFAULT_CONFIG.uSampleRange,
			DEFAULT_CONFIG.vSampleRange
		);
		const { /* tAmount, */ uAmount, vAmount } = config.sampleAmounts;

		// t derivative: non-uniform three-point central difference.
		for (const i of [20, 35, 50]) {
			const j = 7;
			const k = 4;

			const previousIndex = getSampleIndex(i - 1, j, k, uAmount, vAmount);
			const currentIndex = getSampleIndex(i, j, k, uAmount, vAmount);
			const nextIndex = getSampleIndex(i + 1, j, k, uAmount, vAmount);

			const t0 = result.localPositions[3 * previousIndex];
			const t1 = result.localPositions[3 * currentIndex];
			const t2 = result.localPositions[3 * nextIndex];

			const h1 = t1 - t0;
			const h2 = t2 - t1;

			const p0 = getPosition(result.globalPositions, previousIndex);
			const p1 = getPosition(result.globalPositions, currentIndex);
			const p2 = getPosition(result.globalPositions, nextIndex);

			const numericalDerivative: [number, number, number] = [0, 0, 0];

			for (let component = 0; component < 3; ++component) {
				numericalDerivative[component] =
					(-h2 / (h1 * (h1 + h2))) * p0[component] +
					((h2 - h1) / (h1 * h2)) * p1[component] +
					(h1 / (h2 * (h1 + h2))) * p2[component];
			}

			const analyticalDerivative = getJacobianColumn(result.jacobians, currentIndex, 0);

			expectVectorClose(
				analyticalDerivative,
				numericalDerivative,
				2e-3,
				`Phi_t at sample ${currentIndex}`
			);
		}

		// u derivative: uniform central difference.
		for (const j of [5, 10, 15]) {
			const i = 30;
			const k = 4;
			const currentIndex = getSampleIndex(i, j, k, uAmount, vAmount);
			const previousIndex = getSampleIndex(i, j - 1, k, uAmount, vAmount);
			const nextIndex = getSampleIndex(i, j + 1, k, uAmount, vAmount);

			const u0 = result.localPositions[3 * previousIndex + 1];
			const u2 = result.localPositions[3 * nextIndex + 1];
			const p0 = getPosition(result.globalPositions, previousIndex);
			const p2 = getPosition(result.globalPositions, nextIndex);

			const numericalDerivative: [number, number, number] = [
				(p2[0] - p0[0]) / (u2 - u0),
				(p2[1] - p0[1]) / (u2 - u0),
				(p2[2] - p0[2]) / (u2 - u0)
			];

			const analyticalDerivative = getJacobianColumn(result.jacobians, currentIndex, 1);

			expectVectorClose(
				analyticalDerivative,
				numericalDerivative,
				2e-3,
				`Phi_u at sample ${currentIndex}`
			);
		}

		// v derivative: uniform central difference.
		for (const k of [2, 4, 6]) {
			const i = 30;
			const j = 7;
			const currentIndex = getSampleIndex(i, j, k, uAmount, vAmount);
			const previousIndex = getSampleIndex(i, j, k - 1, uAmount, vAmount);
			const nextIndex = getSampleIndex(i, j, k + 1, uAmount, vAmount);

			const v0 = result.localPositions[3 * previousIndex + 2];
			const v2 = result.localPositions[3 * nextIndex + 2];
			const p0 = getPosition(result.globalPositions, previousIndex);
			const p2 = getPosition(result.globalPositions, nextIndex);

			const numericalDerivative: [number, number, number] = [
				(p2[0] - p0[0]) / (v2 - v0),
				(p2[1] - p0[1]) / (v2 - v0),
				(p2[2] - p0[2]) / (v2 - v0)
			];

			const analyticalDerivative = getJacobianColumn(result.jacobians, currentIndex, 2);

			expectVectorClose(
				analyticalDerivative,
				numericalDerivative,
				2e-8,
				`Phi_v at sample ${currentIndex}`
			);
		}
	});

	it('has the expected Jacobian determinant identity', () => {
		calculateKnotData(TEST_KNOT_DATA, TEST_SHAPE);
		integrateRotationDrifts(TEST_KNOT_DATA);
		const result = assembleGeometrySamples(
			TEST_SHAPE,
			TEST_KNOT_DATA,
			TEST_INTERGRATED_ROTATION_DRIFTS,
			DEFAULT_CONFIG.uSampleRange,
			DEFAULT_CONFIG.vSampleRange
		);

		const { tAmount, uAmount, vAmount } = DEFAULT_CONFIG.sampleAmounts;

		for (let i = 0; i < tAmount; i += 11) {
			for (let j = 0; j < uAmount; j += 5) {
				for (let k = 0; k < vAmount; ++k) {
					const sampleIndex = getSampleIndex(i, j, k, uAmount, vAmount);

					const t = result.localPositions[3 * sampleIndex];
					const v = result.localPositions[3 * sampleIndex + 2];

					const phiT = getJacobianColumn(result.jacobians, sampleIndex, 0);
					const phiU = getJacobianColumn(result.jacobians, sampleIndex, 1);
					const phiV = getJacobianColumn(result.jacobians, sampleIndex, 2);

					const tangent = coreVelocityAt(t, TEST_SHAPE);
					const speed = norm3(tangent);
					const unitTangent: [number, number, number] = [
						tangent[0] / speed,
						tangent[1] / speed,
						tangent[2] / speed
					];

					const determinant = dot3(phiT, cross3(phiU, phiV));
					const expectedDeterminant = -v * dot3(unitTangent, phiT);

					expect(determinant).toBeCloseTo(expectedDeterminant, 9);
				}
			}
		}
	});
});
