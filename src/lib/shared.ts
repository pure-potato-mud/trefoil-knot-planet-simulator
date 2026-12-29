import type { Range } from './types';

export const TAU = 2 * Math.PI;
export const INV_TAU = 0.5 * (1 / Math.PI);

export function euclideanModulo(value: number, modulus: number): number {
	return ((value % modulus) + modulus) % modulus;
}

export function det(a: number, b: number, c: number, d: number) {
	return a * d - b * c;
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

export function calculateRangeSamples(
	ret: Float64Array,
	range: Range,
	isEndIncluded: boolean
): Float64Array {
	const len = ret.length;
	const amount = isEndIncluded ? len - 1 : ret.length;
	const start = range.start;
	const stop = range.stop;
	const scalar = (stop - start) / amount;
	for (let i = 0; i < len; ++i) {
		ret[i] = start + i * scalar;
	}
	return ret;
}
