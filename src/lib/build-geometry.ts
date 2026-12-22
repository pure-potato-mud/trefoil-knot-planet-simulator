import { BufferAttribute, BufferGeometry } from 'three';
import { assertAmount, SampleAmounts } from './knot-generator';

export function generateIndeces(indeces: Uint32Array, sampleAmounts: SampleAmounts): Uint32Array {
	const { tAmount, uAmount } = sampleAmounts;
	assertAmount(tAmount, 'tAmount');
	assertAmount(uAmount, 'uAmount');

	for (let i = 0; i < tAmount; ++i) {
		const i1 = (i + 1) % tAmount;
		const baseT = i * uAmount;
		const baseT1 = i1 * uAmount;
		for (let j = 0; j < uAmount; ++j) {
			const j1 = (j + 1) % uAmount;
			const baseTu = baseT + j;
			const baseTu1 = baseT + j1;
			const baseT1u = baseT1 + j;
			const baseT1u1 = baseT1 + j1;
			const base = 6 * baseTu;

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

export function buildKnotGeometry(
	geometry: BufferGeometry,
	positions: BufferAttribute,
	indeces: BufferAttribute,
	normals: BufferAttribute
): BufferGeometry {
	geometry.setAttribute('position', positions);
	positions.needsUpdate = true;
	geometry.setIndex(indeces);
	geometry.setAttribute('normal', normals);
	normals.needsUpdate = true;

	positions.needsUpdate = true;
	return geometry;
}

export function buildLineGeometry(
	geometry: BufferGeometry,
	positions: BufferAttribute
) {
	geometry.setAttribute('position', positions);
	positions.needsUpdate = true;

	return geometry;
}