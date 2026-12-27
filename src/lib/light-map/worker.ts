/// <reference lib="webworker" />
import type { OrbitalElements, SpinAxisElements } from '../orbit-simulator';
import { generateLightMapLut } from './internal/light-map-lut';
import { type LightMapSampleAmounts } from './internal/type';
import { BufferGeometry, Mesh } from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';

Mesh.prototype.raycast = acceleratedRaycast;
BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = (
	event: MessageEvent<{
		aspectRatio: number;
		tubeRadius: number;
		orbitalElements: OrbitalElements;
		spinAxisElements: SpinAxisElements;
		lightMapSampleAmounts: LightMapSampleAmounts;
	}>
) => {
	const { aspectRatio, tubeRadius, orbitalElements, spinAxisElements, lightMapSampleAmounts } =
		event.data;
	const result = generateLightMapLut(
		aspectRatio,
		tubeRadius,
		orbitalElements,
		spinAxisElements,
		lightMapSampleAmounts
	);

	self.postMessage(result, [result.buffer as ArrayBuffer]);
};
