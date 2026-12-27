import { describe, expect, it } from 'vitest';
import {
	type OrbitalElements,
	type OrbitSamples,
	calculateOrbitalQuat,
	calculateEccentricSamples,
	transformToOrbitalPlane,
	calculateMeanSamples,
	calculateSpinAxisQuat
} from './orbit-simulator';

const TAU = 2 * Math.PI;
const EPSILON_DIGITS = 10;

function length3(x: number, y: number, z: number): number {
	return Math.sqrt(x * x + y * y + z * z);
}

function dot3(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
	return ax * bx + ay * by + az * bz;
}

function rotatePoint(
	point: [number, number, number],
	quat: Float64Array
): [number, number, number] {
	const [x, y, z] = point;
	const [qx, qy, qz, qw] = quat;

	const tx = 2 * (qy * z - qz * y);
	const ty = 2 * (qz * x - qx * z);
	const tz = 2 * (qx * y - qy * x);

	return [
		x + qw * tx + qy * tz - qz * ty,
		y + qw * ty + qz * tx - qx * tz,
		z + qw * tz + qx * ty - qy * tx
	];
}

function createOrbitalElements(overrides: Partial<OrbitalElements> = {}): OrbitalElements {
	return {
		eccentricity: 0.6,
		ascendingNode: Math.PI / 3,
		inclination: Math.PI / 4,
		periapsis: Math.PI / 6,
		...overrides
	};
}
function createOrbitSamples(amount: number): OrbitSamples {
	return {
		orbitPositions: new Float64Array(3 * amount),
		noonQuats: new Float64Array(4 * amount)
	};
}

function expectQuatClose(actual: Float64Array, expected: number[]) {
	const dot =
		actual[0] * expected[0] +
		actual[1] * expected[1] +
		actual[2] * expected[2] +
		actual[3] * expected[3];

	expect(Math.abs(dot)).toBeCloseTo(1, EPSILON_DIGITS);
}

function multiplyQuat(a: Float64Array, b: number[]): number[] {
	const [ax, ay, az, aw] = a;
	const [bx, by, bz, bw] = b;

	return [
		aw * bx + ax * bw + ay * bz - az * by,
		aw * by - ax * bz + ay * bw + az * bx,
		aw * bz + ax * by - ay * bx + az * bw,
		aw * bw - ax * bx - ay * by - az * bz
	];
}

function createAxisQuat(axis: 'x' | 'z', angle: number): number[] {
	const half = angle * 0.5;
	const s = Math.sin(half);
	const c = Math.cos(half);

	switch (axis) {
		case 'x':
			return [s, 0, 0, c];
		case 'z':
			return [0, 0, s, c];
	}
}

describe('calculateOrbitalQuat', () => {
	it('should return a unit quaternion', () => {
		const outQuat = new Float64Array(4);
		const { ascendingNode, inclination, periapsis } = createOrbitalElements();

		calculateOrbitalQuat(outQuat, ascendingNode, inclination, periapsis);

		expect(length3(outQuat[0], outQuat[1], outQuat[2]) ** 2 + outQuat[3] ** 2).toBeCloseTo(
			1,
			EPSILON_DIGITS
		);
	});

	it('should return identity quaternion for zero angles', () => {
		const outQuat = new Float64Array(4);
		const { ascendingNode, inclination, periapsis } = createOrbitalElements({
			ascendingNode: 0,
			inclination: 0,
			periapsis: 0
		});

		calculateOrbitalQuat(outQuat, ascendingNode, inclination, periapsis);

		expect(outQuat[0]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(outQuat[1]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(outQuat[2]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(outQuat[3]).toBeCloseTo(1, EPSILON_DIGITS);
	});

	it('should calculate the expected rotation', () => {
		const outQuat = new Float64Array(4);
		const { ascendingNode, inclination, periapsis } = createOrbitalElements({
			ascendingNode: 0,
			inclination: 0,
			periapsis: Math.PI / 2
		});

		calculateOrbitalQuat(outQuat, ascendingNode, inclination, periapsis);

		const result = rotatePoint([1, 0, 0], outQuat);

		expect(result[0]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(result[1]).toBeCloseTo(1, EPSILON_DIGITS);
		expect(result[2]).toBeCloseTo(0, EPSILON_DIGITS);
	});

	it('should overwrite the output array', () => {
		const outQuat = new Float64Array([1, 2, 3, 4]);
		const { ascendingNode, inclination, periapsis } = createOrbitalElements({
			ascendingNode: 0,
			inclination: 0,
			periapsis: 0
		});

		const result = calculateOrbitalQuat(outQuat, ascendingNode, inclination, periapsis);

		expect(result).toBe(outQuat);
		expect(Array.from(outQuat)).toEqual([0, 0, 1, 0]);
	});
});

describe('calculateEccentricSamples', () => {
	it('should generate a circular orbit when eccentricity is zero', () => {
		const amount = 16;
		const outPoints = new Float64Array(amount * 3);

		calculateEccentricSamples(outPoints, amount, 0);

		for (let i = 0; i < amount; ++i) {
			const base = i * 3;
			const x = outPoints[base];
			const y = outPoints[base + 1];
			const z = outPoints[base + 2];

			expect(x * x + y * y).toBeCloseTo(1, EPSILON_DIGITS);
			expect(z).toBeCloseTo(0, EPSILON_DIGITS);
		}
	});

	it('should generate points on the expected ellipse', () => {
		const amount = 32;
		const eccentricity = 0.6;
		const semiMinor = Math.sqrt(1 - eccentricity ** 2);
		const outPoints = new Float64Array(amount * 3);

		calculateEccentricSamples(outPoints, amount, eccentricity);

		for (let i = 0; i < amount; ++i) {
			const base = i * 3;
			const x = outPoints[base];
			const y = outPoints[base + 1];
			const z = outPoints[base + 2];

			const ellipseValue = (x + eccentricity) ** 2 + (y / semiMinor) ** 2;

			expect(ellipseValue).toBeCloseTo(1, EPSILON_DIGITS);
			expect(z).toBeCloseTo(0, EPSILON_DIGITS);
		}
	});

	it('should generate the expected periapsis and apoapsis', () => {
		const amount = 4;
		const eccentricity = 0.6;
		const outPoints = new Float64Array(amount * 3);

		calculateEccentricSamples(outPoints, amount, eccentricity);

		// E = 0: periapsis
		expect(outPoints[0]).toBeCloseTo(1 - eccentricity, EPSILON_DIGITS);
		expect(outPoints[1]).toBeCloseTo(0, EPSILON_DIGITS);

		// E = PI: apoapsis
		expect(outPoints[6]).toBeCloseTo(-1 - eccentricity, EPSILON_DIGITS);
		expect(outPoints[7]).toBeCloseTo(0, EPSILON_DIGITS);
	});

	it('should exclude the end point', () => {
		const amount = 8;
		const eccentricity = 0.4;
		const outPoints = new Float64Array(amount * 3);

		calculateEccentricSamples(outPoints, amount, eccentricity);

		const lastBase = (amount - 1) * 3;
		const lastAngle = ((amount - 1) / amount) * TAU;

		expect(outPoints[lastBase]).toBeCloseTo(Math.cos(lastAngle) - eccentricity, EPSILON_DIGITS);
		expect(outPoints[lastBase + 1]).toBeCloseTo(
			Math.sqrt(1 - eccentricity ** 2) * Math.sin(lastAngle),
			EPSILON_DIGITS
		);
	});

	it('should throw when output array length is invalid', () => {
		const { eccentricity } = createOrbitalElements();
		expect(() => {
			calculateEccentricSamples(new Float64Array(10), 4, eccentricity);
		}).toThrow(RangeError);
	});

	it('should reject invalid eccentricity', () => {
		const amount = 8;
		const outPoints = new Float64Array(amount * 3);

		expect(() => {
			calculateEccentricSamples(outPoints, amount, -0.1);
		}).toThrow(RangeError);

		expect(() => {
			calculateEccentricSamples(outPoints, amount, 1);
		}).toThrow(RangeError);
	});

	it('should reject invalid sample amount', () => {
		const { eccentricity } = createOrbitalElements();
		expect(() => {
			calculateEccentricSamples(new Float64Array(0), 0, eccentricity);
		}).toThrow(RangeError);

		expect(() => {
			calculateEccentricSamples(new Float64Array(3), 1.5, eccentricity);
		}).toThrow(RangeError);
	});
});

describe('calculateMeanSamples', () => {
	it('should generate circular orbit samples when eccentricity is zero', () => {
		const amount = 8;
		const samples = createOrbitSamples(amount);

		calculateMeanSamples(samples, amount, 0);

		for (let i = 0; i < amount; ++i) {
			const basePosition = 3 * i;
			const baseQuat = 4 * i;
			const anomaly = (i / amount) * TAU;
			expect(samples.orbitPositions[basePosition]).toBeCloseTo(Math.cos(anomaly), EPSILON_DIGITS);
			expect(samples.orbitPositions[basePosition + 1]).toBeCloseTo(
				Math.sin(anomaly),
				EPSILON_DIGITS
			);
			expect(samples.orbitPositions[basePosition + 2]).toBeCloseTo(0, EPSILON_DIGITS);

			const noonAngle = anomaly + Math.PI;
			const half = noonAngle * 0.5;

			expectQuatClose(samples.noonQuats.subarray(baseQuat, baseQuat + 4), [
				0,
				0,
				Math.sin(half),
				Math.cos(half)
			]);
		}
	});

	it('should generate the correct elliptical orbit samples', () => {
		const amount = 4;
		const eccentricity = 0.5;
		const samples = createOrbitSamples(amount);

		calculateMeanSamples(samples, amount, eccentricity);

		for (let i = 0; i < amount; ++i) {
			const M = (i / amount) * TAU;
			let E = M;

			for (let j = 0; j < 20; ++j) {
				E -= (E - eccentricity * Math.sin(E) - M) / (1 - eccentricity * Math.cos(E));
			}

			const expectedX = Math.cos(E) - eccentricity;
			const expectedY = Math.sqrt(1 - eccentricity ** 2) * Math.sin(E);

			const base = 3 * i;

			expect(samples.orbitPositions[base]).toBeCloseTo(expectedX, EPSILON_DIGITS);
			expect(samples.orbitPositions[base + 1]).toBeCloseTo(expectedY, EPSILON_DIGITS);
			expect(samples.orbitPositions[base + 2]).toBeCloseTo(0, EPSILON_DIGITS);
		}
	});

	it('should generate unit noon quaternions', () => {
		const amount = 16;
		const samples = createOrbitSamples(amount);

		calculateMeanSamples(samples, amount, 0.8);

		for (let i = 0; i < amount; ++i) {
			const base = 4 * i;

			const x = samples.noonQuats[base];
			const y = samples.noonQuats[base + 1];
			const z = samples.noonQuats[base + 2];
			const w = samples.noonQuats[base + 3];

			expect(x * x + y * y + z * z + w * w).toBeCloseTo(1, EPSILON_DIGITS);
		}
	});

	it('should support zero eccentricity', () => {
		const samples = createOrbitSamples(1);

		expect(() => calculateMeanSamples(samples, 1, 0)).not.toThrow();
	});

	it('should support eccentricity close to one', () => {
		const samples = createOrbitSamples(16);

		expect(() => calculateMeanSamples(samples, 16, 0.999)).not.toThrow();

		for (const value of samples.orbitPositions) {
			expect(Number.isFinite(value)).toBe(true);
		}
	});

	it('should exclude the end point of the orbit', () => {
		const amount = 4;
		const samples = createOrbitSamples(amount);

		calculateMeanSamples(samples, amount, 0);

		// The first and last samples should not be identical.
		const firstX = samples.orbitPositions[0];
		const firstY = samples.orbitPositions[1];

		const lastBase = 3 * (amount - 1);

		expect(
			Math.hypot(
				firstX - samples.orbitPositions[lastBase],
				firstY - samples.orbitPositions[lastBase + 1]
			)
		).toBeGreaterThan(0);
	});

	it('should return the output object', () => {
		const samples = createOrbitSamples(4);

		expect(calculateMeanSamples(samples, 4, 0.5)).toBe(samples);
	});

	it('should throw when amount is invalid', () => {
		const samples = createOrbitSamples(4);

		expect(() => calculateMeanSamples(samples, 0, 0.5)).toThrow(RangeError);
		expect(() => calculateMeanSamples(samples, -1, 0.5)).toThrow(RangeError);
		expect(() => calculateMeanSamples(samples, 1.5, 0.5)).toThrow(RangeError);
	});

	it('should throw when output array lengths are invalid', () => {
		expect(() =>
			calculateMeanSamples(
				{
					orbitPositions: new Float64Array(11),
					noonQuats: new Float64Array(16)
				},
				4,
				0.5
			)
		).toThrow(RangeError);

		expect(() =>
			calculateMeanSamples(
				{
					orbitPositions: new Float64Array(12),
					noonQuats: new Float64Array(15)
				},
				4,
				0.5
			)
		).toThrow(RangeError);
	});

	it('should throw when eccentricity is outside [0, 1)', () => {
		const samples = createOrbitSamples(4);

		expect(() => calculateMeanSamples(samples, 4, -0.1)).toThrow(RangeError);
		expect(() => calculateMeanSamples(samples, 4, 1)).toThrow(RangeError);
	});
});

describe('transformToOrbitalPlane', () => {
	it('should preserve points for identity quaternion', () => {
		const points = new Float64Array([1, 2, 0, -4, 5, 0, 7, -8, 0]);

		const original = points.slice();
		const identity = new Float64Array([0, 0, 0, 1]);

		const result = transformToOrbitalPlane(points, identity);

		expect(result).toBe(points);
		expect(points).toEqual(original);
	});

	it('should rotate points around the Z axis', () => {
		const points = new Float64Array([1, 0, 0]);
		const halfAngle = Math.PI / 4;

		const quat = new Float64Array([0, 0, Math.sin(halfAngle), Math.cos(halfAngle)]);

		transformToOrbitalPlane(points, quat);

		expect(points[0]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(points[1]).toBeCloseTo(1, EPSILON_DIGITS);
		expect(points[2]).toBeCloseTo(0, EPSILON_DIGITS);
	});

	it('should rotate points around the X axis', () => {
		const points = new Float64Array([0, 1, 0]);
		const halfAngle = Math.PI / 4;

		const quat = new Float64Array([Math.sin(halfAngle), 0, 0, Math.cos(halfAngle)]);

		transformToOrbitalPlane(points, quat);

		expect(points[0]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(points[1]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(points[2]).toBeCloseTo(1, EPSILON_DIGITS);
	});

	it('should preserve point lengths', () => {
		const points = new Float64Array([1, 2, 0, -4, 5, 0, 7, -8, 0]);

		const original = points.slice();
		const { ascendingNode, inclination, periapsis } = createOrbitalElements();
		const quat = calculateOrbitalQuat(new Float64Array(4), ascendingNode, inclination, periapsis);

		transformToOrbitalPlane(points, quat);

		for (let i = 0; i < points.length; i += 3) {
			const before = length3(original[i], original[i + 1], original[i + 2]);

			const after = length3(points[i], points[i + 1], points[i + 2]);

			expect(after).toBeCloseTo(before, EPSILON_DIGITS);
		}
	});

	it('should transform multiple points', () => {
		const points = new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);

		const quat = new Float64Array([0, 0, Math.sin(Math.PI / 4), Math.cos(Math.PI / 4)]);

		transformToOrbitalPlane(points, quat);

		expect(points[0]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(points[1]).toBeCloseTo(1, EPSILON_DIGITS);

		expect(points[3]).toBeCloseTo(-1, EPSILON_DIGITS);
		expect(points[4]).toBeCloseTo(0, EPSILON_DIGITS);

		expect(points[6]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(points[7]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(points[8]).toBeCloseTo(0, EPSILON_DIGITS);
	});

	it('should overwrite the output array', () => {
		const points = new Float64Array([1, 0, 0]);
		const quat = new Float64Array([0, 0, Math.sin(Math.PI / 4), Math.cos(Math.PI / 4)]);

		const result = transformToOrbitalPlane(points, quat);

		expect(result).toBe(points);
		expect(points[0]).toBeCloseTo(0, EPSILON_DIGITS);
		expect(points[1]).toBeCloseTo(1, EPSILON_DIGITS);
	});

	it('should throw when output array length is invalid', () => {
		expect(() => {
			transformToOrbitalPlane(new Float64Array(4), new Float64Array([0, 0, 0, 1]));
		}).toThrow(RangeError);
	});
});

describe('orbit simulation pipeline', () => {
	it('should generate points on the expected orbital plane', () => {
		const amount = 32;
		const { ascendingNode, inclination, periapsis, eccentricity } = createOrbitalElements();

		const points = calculateEccentricSamples(new Float64Array(amount * 3), amount, eccentricity);

		const quat = calculateOrbitalQuat(new Float64Array(4), ascendingNode, inclination, periapsis);

		transformToOrbitalPlane(points, quat);

		// The normal of the orbital plane is the rotated Z axis.
		const normal = rotatePoint([0, 0, 1], quat);

		for (let i = 0; i < amount; ++i) {
			const base = i * 3;

			const point = [points[base], points[base + 1], points[base + 2]] as const;

			expect(dot3(point[0], point[1], point[2], normal[0], normal[1], normal[2])).toBeCloseTo(
				0,
				EPSILON_DIGITS
			);
		}
	});

	it('should preserve the elliptical orbit geometry after rotation', () => {
		const amount = 32;
		const eccentricity = 0.6;
		const { ascendingNode, inclination, periapsis } = createOrbitalElements();

		const points = calculateEccentricSamples(new Float64Array(amount * 3), amount, eccentricity);

		const quat = calculateOrbitalQuat(new Float64Array(4), ascendingNode, inclination, periapsis);

		// Transform the ellipse center (focus at origin).
		const center = rotatePoint([-eccentricity, 0, 0], quat);

		transformToOrbitalPlane(points, quat);

		for (let i = 0; i < amount; ++i) {
			const base = i * 3;

			const dx = points[base] - center[0];
			const dy = points[base + 1] - center[1];
			const dz = points[base + 2] - center[2];

			// Recover the original ellipse coordinates by
			// applying the inverse quaternion.
			const inverseQuat = new Float64Array([-quat[0], -quat[1], -quat[2], quat[3]]);

			const local = rotatePoint([dx, dy, dz], inverseQuat);

			const ellipseValue = local[0] ** 2 + local[1] ** 2 / (1 - eccentricity ** 2);

			expect(ellipseValue).toBeCloseTo(1, EPSILON_DIGITS);
		}
	});
});

describe('calculateSpinAxisQuat', () => {
	it('should return identity when all rotations are zero', () => {
		const out = new Float64Array(4);
		const orbitQuat = new Float64Array([0, 0, 0, 1]);

		calculateSpinAxisQuat(out, orbitQuat, {
			azimuth: 0,
			tilt: 0
		});

		expectQuatClose(out, [0, 0, 0, 1]);
	});

	it('should apply azimuth rotation around Z', () => {
		const out = new Float64Array(4);
		const orbitQuat = new Float64Array([0, 0, 0, 1]);
		const azimuth = Math.PI / 2;

		calculateSpinAxisQuat(out, orbitQuat, {
			azimuth,
			tilt: 0
		});

		expectQuatClose(out, createAxisQuat('z', azimuth));
	});

	it('should apply tilt rotation around X', () => {
		const out = new Float64Array(4);
		const orbitQuat = new Float64Array([0, 0, 0, 1]);
		const tilt = Math.PI / 2;

		calculateSpinAxisQuat(out, orbitQuat, {
			azimuth: 0,
			tilt
		});

		expectQuatClose(out, createAxisQuat('x', tilt));
	});

	it('should compose azimuth and tilt in Z-X order', () => {
		const out = new Float64Array(4);
		const orbitQuat = new Float64Array([0, 0, 0, 1]);

		const azimuth = Math.PI / 3;
		const tilt = Math.PI / 4;

		calculateSpinAxisQuat(out, orbitQuat, {
			azimuth,
			tilt
		});

		const expected = multiplyQuat(
			new Float64Array(createAxisQuat('z', azimuth)),
			createAxisQuat('x', tilt)
		);

		expectQuatClose(out, expected);
	});

	it('should apply orbital rotation before local spin-axis rotation', () => {
		const out = new Float64Array(4);

		const orbitQuat = new Float64Array(createAxisQuat('z', Math.PI / 3));

		const azimuth = Math.PI / 4;
		const tilt = Math.PI / 6;

		calculateSpinAxisQuat(out, orbitQuat, {
			azimuth,
			tilt
		});

		const localQuat = multiplyQuat(
			new Float64Array(createAxisQuat('z', azimuth)),
			createAxisQuat('x', tilt)
		);

		const expected = multiplyQuat(orbitQuat, localQuat);

		expectQuatClose(out, expected);
	});

	it('should generate a unit quaternion', () => {
		const out = new Float64Array(4);
		const orbitQuat = new Float64Array([0.2, 0.3, 0.4, Math.sqrt(0.71)]);

		calculateSpinAxisQuat(out, orbitQuat, {
			azimuth: 1.2,
			tilt: 0.7
		});

		const normSquared = out[0] ** 2 + out[1] ** 2 + out[2] ** 2 + out[3] ** 2;

		expect(normSquared).toBeCloseTo(1, EPSILON_DIGITS);
	});

	it('should support output aliasing orbitQuat', () => {
		const quat = new Float64Array(createAxisQuat('z', Math.PI / 4));
		const expected = multiplyQuat(
			quat,
			multiplyQuat(
				new Float64Array(createAxisQuat('z', Math.PI / 6)),
				createAxisQuat('x', Math.PI / 3)
			)
		);

		calculateSpinAxisQuat(quat, quat, {
			azimuth: Math.PI / 6,
			tilt: Math.PI / 3
		});

		expectQuatClose(quat, expected);
	});

	it('should throw when quaternion array lengths are invalid', () => {
		expect(() =>
			calculateSpinAxisQuat(new Float64Array(3), new Float64Array(4), { azimuth: 0, tilt: 0 })
		).toThrow(RangeError);

		expect(() =>
			calculateSpinAxisQuat(new Float64Array(4), new Float64Array(3), { azimuth: 0, tilt: 0 })
		).toThrow(RangeError);
	});

	it('should throw when angles are not finite', () => {
		const out = new Float64Array(4);
		const orbitQuat = new Float64Array([0, 0, 0, 1]);

		expect(() =>
			calculateSpinAxisQuat(out, orbitQuat, {
				azimuth: NaN,
				tilt: 0
			})
		).toThrow(RangeError);

		expect(() =>
			calculateSpinAxisQuat(out, orbitQuat, {
				azimuth: 0,
				tilt: Infinity
			})
		).toThrow(RangeError);
	});
});
