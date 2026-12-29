import { BufferAttribute, BufferGeometry } from 'three';
import KnotWorker from './knot.worker?worker';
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
const DEFAULT_T_AMOUNT = 450;
const DEFAULT_U_AMOUNT = 50;

export function createKnotSampleCalculator(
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
	const knotIndicesBuffer = new Uint32Array(6 * tAmount * uAmount);
	const knotPosBuffer = new Float32Array(
		knotCalculationBuffer.core.geometrySamples.globalPositions.length
	);
	const knotRawNormals = new Float64Array(3 * rawTAmount * rawUAmount);
	const knotNormalsBuffer = new Float32Array(3 * rawTAmount * rawUAmount);

	const knotUvsBuffer = new Float32Array(2 * rawTAmount * rawUAmount);

	return (aspectRatio: number, tubeRadius: number) => {
		const shape: Shape = { aspectRatio: aspectRatio, tubeRadius: tubeRadius };
		const vSampleRange: Range = { start: tubeRadius, stop: tubeRadius };
		const sampleConfig: SampleConfig = { sampleAmounts, uSampleRange, vSampleRange };
		updateShapeCache(shapeCache, shape);
		const geometrySamples = calculateGeometrySamples(
			shapeCache,
			knotCalculationBuffer,
			sampleConfig
		);
		calculateIndices(knotIndicesBuffer, sampleAmounts, isEndIncluded);
		knotPosBuffer.set(geometrySamples.globalPositions);
		calculateSurfaceNormal(knotRawNormals, geometrySamples);
		knotNormalsBuffer.set(knotRawNormals);
		calculateKnotUvs(knotUvsBuffer, sampleAmounts, geometrySamples);
		return { knotPosBuffer, knotIndicesBuffer, knotNormalsBuffer, knotUvsBuffer };
	};
}

export function updateGeometry(
	geometry: BufferGeometry,
	buffers: {
		knotPosBuffer: Float32Array;
		knotIndicesBuffer: Uint32Array;
		knotNormalsBuffer: Float32Array;
		knotUvsBuffer: Float32Array;
	}
) {
	const { knotPosBuffer, knotIndicesBuffer, knotNormalsBuffer, knotUvsBuffer } = buffers;
	const knotIndices = new BufferAttribute(knotIndicesBuffer, 1);
	const knotPos = new BufferAttribute(knotPosBuffer, 3);
	const knotNormals = new BufferAttribute(knotNormalsBuffer, 3);
	const knotUvs = new BufferAttribute(knotUvsBuffer, 2);
	buildKnotGeometry(geometry, knotPos, knotIndices, knotNormals, knotUvs);
}

export class KnotWorkbench {
	/* slider values (need const `DEFAULT_*`) */
	aspectRatio = $state(DEFAULT_ASPECT_RATIO);
	tubeRadius = $state(DEFAULT_TUBE_RADIUS);
	tAmount = $state(DEFAULT_T_AMOUNT);
	uAmount = $state(DEFAULT_U_AMOUNT);

	/* other */
	sceneTrigger: (() => void) | undefined = $state(undefined);
	areSamplesCreating = $state(false);
	readonly previewGeometry = new BufferGeometry();
	readonly geometry = new BufferGeometry();

	#worker!: Worker;

	onReset = () => {
		this.aspectRatio = DEFAULT_ASPECT_RATIO;
		this.tubeRadius = DEFAULT_TUBE_RADIUS;
		this.tAmount = DEFAULT_T_AMOUNT;
		this.uAmount = DEFAULT_U_AMOUNT;
	};

	onCalculate = () => {
		this.areSamplesCreating = true;

		this.#worker.postMessage({
			aspectRatio: this.aspectRatio,
			tubeRadius: this.tubeRadius,
			tAmount: this.tAmount,
			uAmount: this.uAmount
		});
	};

	constructor() {
		const tAmount = 181;
		const uAmount = 21;
		const isEndIncluded: [boolean, boolean, boolean] = [true, true, false];
		const calculateSample = createKnotSampleCalculator(tAmount, uAmount, isEndIncluded);

		$effect(() => {
			this.#worker = new KnotWorker();

			this.#worker.onmessage = (
				e: MessageEvent<{
					knotPosBuffer: Float32Array;
					knotIndicesBuffer: Uint32Array;
					knotNormalsBuffer: Float32Array;
					knotUvsBuffer: Float32Array;
					sampleAmounts: SampleAmounts;
					isEndIncluded: [boolean, boolean, boolean];
				}>
			) => {
				updateGeometry(this.geometry, e.data);
				this.areSamplesCreating = false;
			};

			this.#worker.onerror = (e: ErrorEvent) => {
				console.error('KnotWorker error:', e.message, e.error);
				this.areSamplesCreating = false;
			};

			this.#worker.onmessageerror = (e: MessageEvent) => {
				console.error('KnotWorker message error:', e);
				this.areSamplesCreating = false;
			};

			return () => {
				this.#worker.terminate();
			};
		});

		$effect(() => {
			const buffers = calculateSample(this.aspectRatio, this.tubeRadius);
			updateGeometry(this.previewGeometry, buffers);
			this.sceneTrigger?.();
		});
	}
}
