import type { Range } from '$lib/types';

export interface SampleAmounts {
	tAmount: number;
	uAmount: number;
	vAmount: number;
}

export interface SampleConfig {
	sampleAmounts: SampleAmounts;
	uSampleRange: Range;
	vSampleRange: Range;
}

export interface Shape {
	aspectRatio: number;
	tubeRadius: number;
}

export interface ShapeCache {
	raRt: number;
	a: number;
	b: number;
	dArcTrigScalar: number;
	arcTrigScalar: number;
}

export interface KnotCore {
	isEndIncluded: [boolean, boolean, boolean];
	geometrySamples: GeometrySamples;
	ts: Float64Array;
	us: Float64Array;
	vs: Float64Array;
	components: Float64Array;
	rotationDrifts: Float64Array;
	integratedDrifts: Float64Array;
}

// no T0, T, dT included.
export interface KnotDebug {
	alphas: Float64Array;
	dAlphas: Float64Array;
	rawFrame: Float64Array;
	derivativeRawFrame: Float64Array;
	frame: Float64Array;
	derivativeFrame: Float64Array;
}

export interface KnotCalculationData {
	core: KnotCore;
	debug?: KnotDebug;
}

export interface IntegratedRotationDrifts {
	integratedDrifts: Float64Array;
	thetaNet: number;
}

export interface GeometrySamples {
	localPositions: Float64Array;
	globalPositions: Float64Array;
	jacobians: Float64Array;
}
