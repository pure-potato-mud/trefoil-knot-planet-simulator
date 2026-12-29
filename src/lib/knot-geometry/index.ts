import type {
	GeometrySamples,
	KnotCalculationData,
	SampleConfig,
	ShapeCache
} from './internal/types';
import {
	assembleGeometrySamples,
	calculateKnotData,
	integrateRotationDrifts
} from './internal/knot-geometry';

export type {
	GeometrySamples,
	Shape,
	ShapeCache,
	SampleAmounts,
	SampleConfig
} from './internal/types';
export {
	calculateIndices,
	calculateKnotUvs,
	calculateSurfaceNormal,
	createKnotCalculationData,
	updateShapeCache,
	validateSampleAmounts
} from './internal/knot-geometry';

export function calculateGeometrySamples(
	shapeCache: ShapeCache,
	knotCalculationData: KnotCalculationData,
	sampleConfig: SampleConfig
): GeometrySamples {
	const core = knotCalculationData.core;
	calculateKnotData(core, shapeCache);
	const drifts = integrateRotationDrifts(core);
	return assembleGeometrySamples(
		shapeCache,
		knotCalculationData,
		drifts,
		sampleConfig.uSampleRange,
		sampleConfig.vSampleRange
	);
}
