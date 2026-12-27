import { BufferAttribute, BufferGeometry } from 'three';
import {
	Shape,
	SampleAmounts,
	type SampleConfig,
	type Range,
	createKnotCalculationData,
	calculateGeometrySamples,
	calculateSurfaceNormal
} from '../../lib/knot-generator';
import { generateIndices, buildKnotGeometry, calculateKnotUvs } from '../../lib/build-geometry';

export class KnotWorkbench {
	aspectRatio = $state(9.098504293);
	tubeRadius = $state(0.25);
	sceneTrigger = $state<(() => void) | undefined>(undefined);
	readonly geometry = new BufferGeometry();

	constructor() {
		const tAmount = 180;
		const uAmount = 20;
		const sampleAmounts = new SampleAmounts(tAmount, uAmount, 1);
		const uSampleRange: Range = { start: 0, stop: 2 * Math.PI };

		const knotCalculationBuffer = createKnotCalculationData(sampleAmounts);
		const knotIndices = new BufferAttribute(
			generateIndices(new Uint32Array(6 * tAmount * uAmount), sampleAmounts),
			1
		);
		const knotPosBuffer = new Float32Array(
			knotCalculationBuffer.geometrySamples.globalPositions.length
		);
		const knotPos = new BufferAttribute(knotPosBuffer, 3);
		const knotRawNormals = new Float64Array(3 * tAmount * uAmount);
		const knotNormalsBuffer = new Float32Array(3 * tAmount * uAmount);
		const knotNormals = new BufferAttribute(knotNormalsBuffer, 3);

		const knotUvsBuffer = new Float32Array(2 * tAmount * uAmount);
		const knotUvs = new BufferAttribute(knotUvsBuffer, 2);

		$effect(() => {
			const shape = new Shape(this.aspectRatio, this.tubeRadius);
			const vSampleRange: Range = { start: this.tubeRadius, stop: this.tubeRadius };
			const sampleConfig: SampleConfig = { sampleAmounts, uSampleRange, vSampleRange };
			const geometrySamples = calculateGeometrySamples(shape, knotCalculationBuffer, sampleConfig);

			knotPosBuffer.set(geometrySamples.globalPositions);
			calculateSurfaceNormal(knotRawNormals, geometrySamples);
			knotNormalsBuffer.set(knotRawNormals);
			calculateKnotUvs(knotUvsBuffer, sampleAmounts, geometrySamples);

			buildKnotGeometry(this.geometry, knotPos, knotIndices, knotNormals, knotUvs);
			this.sceneTrigger?.();
		});
	}
}
