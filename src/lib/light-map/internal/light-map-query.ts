import type { LightMapSampleAmounts } from './type';

export interface LightMapLut {
	samples: Float64Array;
	amounts: LightMapSampleAmounts;
}

export interface LightMapTimeSlice {
	orbitIndex: number;
	spinIndex: number;
	samples: Float64Array;
}

export interface TimeIndices {
	orbit: number;
	rotation: number;
}

export function getTimeIndices(timeIndex: number, amounts: LightMapSampleAmounts): TimeIndices {
	const { revolution, rotation } = amounts;

	if (timeIndex < 0 || timeIndex >= revolution * rotation) {
		throw new RangeError('Time index out of range.');
	}

	return {
		orbit: Math.floor(timeIndex / rotation),
		rotation: timeIndex % rotation
	};
}

function timeIndexToLutOffset(timeIndex: number, amounts: LightMapSampleAmounts): number {
	const { revolution, rotation } = amounts;

	const orbitIndex = Math.floor(timeIndex / rotation);
	const spinIndex = timeIndex % rotation;

	return (spinIndex * revolution + orbitIndex) * amounts.knot * amounts.tube;
}

export function getLightMapTimeSlice(lut: LightMapLut, timeIndex: number): Float64Array {
	const { knot, tube, revolution, rotation } = lut.amounts;

	if (timeIndex < 0 || timeIndex >= revolution * rotation) {
		throw new RangeError('Time index out of range.');
	}

	const sliceSize = knot * tube;
	const offset = timeIndexToLutOffset(timeIndex, lut.amounts);

	return lut.samples.subarray(offset, offset + sliceSize);
}
