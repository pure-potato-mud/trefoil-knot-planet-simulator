/// <reference lib="webworker" />

import { createKnotSampleCalculator } from './knot.svelte';

declare const self: DedicatedWorkerGlobalScope;

self.onmessage = (
	event: MessageEvent<{
		aspectRatio: number;
		tubeRadius: number;
		tAmount: number;
		uAmount: number;
	}>
) => {
	const isEndIncluded: [boolean, boolean, boolean] = [false, false, false];
	const { aspectRatio, tubeRadius, tAmount, uAmount } = event.data;
	const calculateSample = createKnotSampleCalculator(tAmount, uAmount, isEndIncluded);
	const samples = calculateSample(aspectRatio, tubeRadius);
	const { knotPosBuffer, knotIndicesBuffer, knotNormalsBuffer, knotUvsBuffer, sampleAmounts } =
		samples;

	self.postMessage(
		{
			knotPosBuffer,
			knotIndicesBuffer,
			knotNormalsBuffer,
			knotUvsBuffer,
			sampleAmounts,
			isEndIncluded
		},
		[knotPosBuffer.buffer, knotIndicesBuffer.buffer, knotNormalsBuffer.buffer, knotUvsBuffer.buffer]
	);
};
