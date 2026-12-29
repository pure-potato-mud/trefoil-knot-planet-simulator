import { BufferAttribute, BufferGeometry } from 'three';
import {
	type SampleAmounts,
	type SampleConfig,
	type Shape,
	type ShapeCache,
	calculateSurfaceNormal,
	calculateGeometrySamples,
	createKnotCalculationData,
	updateShapeCache,
	calculateIndices,
	calculateKnotUvs
} from '$lib/knot-geometry';
import type { Range } from '$lib/types';
import { TAU } from '$lib/shared';
import { buildKnotGeometry } from './geometry-helper';

const DEFAULT_ASPECT_RATIO = 9.098504293;
const DEFAULT_TUBE_RADIUS = 0.25;

function createGeometryBuffers(
	rawTAmount: number,
	rawUAmount: number,
	isEndIncluded: [boolean, boolean, boolean]
) {
	const sampleAmounts: SampleAmounts = { tAmount: rawTAmount, uAmount: rawUAmount, vAmount: 1 };
	const uSampleRange: Range = { start: 0, stop: TAU };
	const shapeCache: ShapeCache = {
		raRt: 0,
		a: 0,
		b: 0,
		dArcTrigScalar: 0,
		arcTrigScalar: 0
	};

	const tAmount = isEndIncluded[0] ? rawTAmount - 1 : rawTAmount;
	const uAmount = isEndIncluded[1] ? rawUAmount - 1 : rawUAmount;

	const knotCalculationBuffer = createKnotCalculationData(sampleAmounts, isEndIncluded, false);
	const knotIndices = new BufferAttribute(
		calculateIndices(new Uint32Array(6 * tAmount * uAmount), sampleAmounts, isEndIncluded),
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

	return {
		shapeCache,
		sampleAmounts,
		uSampleRange,
		knotCalculationBuffer,
		knotPosBuffer,
		knotRawNormals,
		knotNormalsBuffer,
		knotUvsBuffer,
		knotPos,
		knotIndices,
		knotNormals,
		knotUvs
	};
}

function createGeometryUpdater() {
	const rawTAmount = 181;
	const rawUAmount = 21;
	const isEndIncluded: [boolean, boolean, boolean] = [true, true, false];

	const {
		shapeCache,
		sampleAmounts,
		uSampleRange,
		knotCalculationBuffer,
		knotPosBuffer,
		knotRawNormals,
		knotNormalsBuffer,
		knotUvsBuffer,
		knotPos,
		knotIndices,
		knotNormals,
		knotUvs
	} = createGeometryBuffers(rawTAmount, rawUAmount, isEndIncluded);

	return (geometry: BufferGeometry, aspectRatio: number, tubeRadius: number) => {
		const shape: Shape = { aspectRatio: aspectRatio, tubeRadius: tubeRadius };
		updateShapeCache(shapeCache, shape);
		const vSampleRange: Range = { start: tubeRadius, stop: tubeRadius };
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

		buildKnotGeometry(geometry, knotPos, knotIndices, knotNormals, knotUvs);
	};
}

export class KnotWorkbench {
	/* slider values (need const `DEFAULT_*`) */
	aspectRatio = $state(DEFAULT_ASPECT_RATIO);
	tubeRadius = $state(DEFAULT_TUBE_RADIUS);

	/* other */
	sceneTrigger: (() => void) | undefined = $state(undefined);
	isCreatingSampling = $state(false);
	readonly geometry = new BufferGeometry();

	onReset = () => {
		this.aspectRatio = DEFAULT_ASPECT_RATIO;
		this.tubeRadius = DEFAULT_TUBE_RADIUS;
	};

	constructor() {
		const updateGeometry = createGeometryUpdater();

		$effect(() => {
			updateGeometry(this.geometry, this.aspectRatio, this.tubeRadius);
			this.sceneTrigger?.();
		});
	}
}
