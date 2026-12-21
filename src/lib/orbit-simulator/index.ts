// <<requirement>>
// for preview:
// input orbitData, sampleCount | output points-for-line(include end, and similar to uniform space)
// for calculation:
// inpit orbitData, sampleCount | output OrbitalPosSamples Rotations
// need to pass buffer

import {
	calculateEccentricSamples,
	calculateMeanSamples,
	calculateOrbitalQuat,
	transformToOrbitalPlane,
	type OrbitalElements,
	type OrbitSamples
} from './internal/orbit-simulator';

export {
	type OrbitalElements,
	type SpinAxisElements,
	type OrbitSamples,
	calculateSpinAxisQuat
} from './internal/orbit-simulator';

export function calculateOrbitSamples(
	orbitSamples: OrbitSamples,
	orbitQuat: Float64Array,
	amount: number,
	orbitalElements: OrbitalElements
): OrbitSamples {
	const { ascendingNode, inclination, periapsis, eccentricity } = orbitalElements;
	calculateOrbitalQuat(orbitQuat, ascendingNode, inclination, periapsis);
	calculateMeanSamples(orbitSamples, amount, eccentricity);
	transformToOrbitalPlane(orbitSamples.orbitPositions, orbitQuat);
	return orbitSamples;
}

export function calculatePreviewOrbitSamples(
	outpoints: Float64Array,
	orbitQuat: Float64Array,
	amount: number,
	orbitalElements: OrbitalElements
): Float64Array {
	const { ascendingNode, inclination, periapsis, eccentricity } = orbitalElements;
	calculateOrbitalQuat(orbitQuat, ascendingNode, inclination, periapsis);
	calculateEccentricSamples(outpoints, amount, eccentricity);
	return transformToOrbitalPlane(outpoints, orbitQuat);
}
