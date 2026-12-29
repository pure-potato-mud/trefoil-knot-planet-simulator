import { BufferAttribute, BufferGeometry } from 'three';
import type { GeometrySamples, SampleAmounts } from './knot-geometry';
import { assertAmount } from './shared';

const INV_TAU = 0.5 * (1 / Math.PI);

export function generateIndices(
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

export function buildKnotGeometry(
	geometry: BufferGeometry,
	positions: BufferAttribute,
	indices: BufferAttribute,
	normals: BufferAttribute,
	uvs: BufferAttribute
): BufferGeometry {
	geometry.setAttribute('position', positions);
	positions.needsUpdate = true;
	geometry.setIndex(indices);
	geometry.setAttribute('normal', normals);
	normals.needsUpdate = true;
	geometry.setAttribute('uv', uvs);
	uvs.needsUpdate = true;
	geometry.computeBoundingSphere();

	return geometry;
}

export function buildLineGeometry(geometry: BufferGeometry, positions: BufferAttribute) {
	geometry.setAttribute('position', positions);
	positions.needsUpdate = true;

	return geometry;
}
