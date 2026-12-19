import {
	Shape,
	type SampleConfig,
	type KnotCalculationData,
	type GeometrySamples,
	calculateKnotData,
	integrateRotationDrifts,
	assembleGeometrySamples
} from './internal/knot-generator';

export {
	Shape,
	SampleAmounts,
	type SampleConfig,
	type Range,
	type GeometrySamples,
	assertAmount,
	createKnotCalculationData,
	calculateSurfaceNormal
} from './internal/knot-generator';

export function calculateGeometrySamples(
	shape: Shape,
	knotCalculationData: KnotCalculationData,
	sampleConfig: SampleConfig
): GeometrySamples {
	calculateKnotData(knotCalculationData, shape);
	const drifts = integrateRotationDrifts(knotCalculationData);
	return assembleGeometrySamples(
		shape,
		knotCalculationData,
		drifts,
		sampleConfig.uSampleRange,
		sampleConfig.vSampleRange
	);
}
