import { BufferAttribute, BufferGeometry } from 'three';
import {
	type SampleAmounts,
	type SampleConfig,
	type Shape,
	type ShapeCache,
	calculateSurfaceNormal,
	calculateGeometrySamples,
	createKnotCalculationData,
	updateShapeCache
} from '$lib/knot-geometry';
import type { Range } from '$lib/types';
import { TAU } from '$lib/shared';
import { buildKnotGeometry, calculateKnotUvs, generateIndices } from '$lib/geometry-builder';

const defaultAspectRatio = 9.098504293;
const defaultTubeRadius = 0.25;

export class KnotWorkbench {
	aspectRatio = $state(defaultAspectRatio);
	tubeRadius = $state(defaultTubeRadius);
	sceneTrigger = $state<(() => void) | undefined>(undefined);
	readonly geometry = new BufferGeometry();

	onReset=()=>{
		this.aspectRatio = defaultAspectRatio;
		this.tubeRadius = defaultTubeRadius;
	}

	constructor() {
		const rawTAmount = 181;
		const rawUAmount = 21;
		const sampleAmounts: SampleAmounts = { tAmount: rawTAmount, uAmount: rawUAmount, vAmount: 1 };
		const uSampleRange: Range = { start: 0, stop: TAU };
		const shapeCache: ShapeCache = {
			raRt: 0,
			a: 0,
			b: 0,
			dArcTrigScalar: 0,
			arcTrigScalar: 0
		};

		const isEndIncluded: [boolean, boolean, boolean] = [true, true, false];
		const tAmount = isEndIncluded[0] ? rawTAmount - 1 : rawTAmount;
		const uAmount = isEndIncluded[0] ? rawUAmount - 1 : rawUAmount;

		const knotCalculationBuffer = createKnotCalculationData(sampleAmounts, isEndIncluded, false);
		const knotIndices = new BufferAttribute(
			generateIndices(new Uint32Array(6 * tAmount * uAmount), sampleAmounts, isEndIncluded),
			1
		);
		const knotPosBuffer = new Float32Array(
			knotCalculationBuffer.core.geometrySamples.globalPositions.length
		);
		const knotPos = new BufferAttribute(knotPosBuffer, 3);
		const knotRawNormals = new Float64Array(3 * rawTAmount * rawUAmount);
		const knotNormalsBuffer = new Float32Array(3 * rawTAmount * rawUAmount);
		const knotNormals = new BufferAttribute(knotNormalsBuffer, 3);

		const knotUvsBuffer = new Float32Array(2 * rawTAmount * rawUAmount);
		const knotUvs = new BufferAttribute(knotUvsBuffer, 2);

		$effect(() => {
			const shape: Shape = { aspectRatio: this.aspectRatio, tubeRadius: this.tubeRadius };
			updateShapeCache(shapeCache, shape);
			const vSampleRange: Range = { start: this.tubeRadius, stop: this.tubeRadius };
			const sampleConfig: SampleConfig = { sampleAmounts, uSampleRange, vSampleRange };
			const geometrySamples = calculateGeometrySamples(
				shapeCache,
				knotCalculationBuffer,
				sampleConfig
			);

			knotPosBuffer.set(geometrySamples.globalPositions);
			calculateSurfaceNormal(knotRawNormals, geometrySamples);
			knotNormalsBuffer.set(knotRawNormals);
			calculateKnotUvs(knotUvsBuffer, sampleAmounts, geometrySamples);

			buildKnotGeometry(this.geometry, knotPos, knotIndices, knotNormals, knotUvs);
			this.sceneTrigger?.();
		});
	}
}
