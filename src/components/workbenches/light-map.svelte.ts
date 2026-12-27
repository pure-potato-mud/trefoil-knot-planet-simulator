import LightMapWorker from '../../lib/light-map/worker?worker';
import {
	getLightMapTimeSlice,
	createLightMapTexture,
	createDefaultLightMapTexture,
	type LightMapLut,
	type LightMapSampleAmounts
} from '../../lib/light-map';

import type { KnotWorkbench } from './knot.svelte';
import type { OrbitWorkbench } from './orbit.svelte';

import type { DataTexture } from 'three';
import { untrack } from 'svelte';

export class LightMapWorkbench {
	isComputing = $state(false);

	lut = $state.raw<LightMapLut | undefined>(undefined);
	texture = $state.raw<DataTexture>(createDefaultLightMapTexture());

	timeIndex = $state(0);

	knotSampleAmount = $state(270);
	tubeSampleAmount = $state(30);
	revolutionSampleAmount = $state(12);
	rotationSampleAmount = $state(24);

	sampleAmounts = $derived<LightMapSampleAmounts>({
		knot: this.knotSampleAmount,
		tube: this.tubeSampleAmount,
		revolution: this.revolutionSampleAmount,
		rotation: this.rotationSampleAmount
	});

	#worker!: Worker;
	#knot: KnotWorkbench;
	#orbit: OrbitWorkbench;

	#pendingSampleAmounts?: LightMapSampleAmounts;

	constructor(knot: KnotWorkbench, orbit: OrbitWorkbench) {
		this.#knot = knot;
		this.#orbit = orbit;

		$effect(() => {
			if (!this.lut) return;

			this.#updateTexture(this.timeIndex);
		});

		$effect(() => {
			this.#worker = new LightMapWorker();

			this.#worker.onmessage = (e: MessageEvent<Float64Array>) => {
				const lut: LightMapLut = {
					samples: e.data,
					amounts: this.#pendingSampleAmounts!
				};

				this.lut = lut;
				this.#updateTexture(this.timeIndex);

				this.isComputing = false;
			};

			this.#worker.onerror = (e: ErrorEvent) => {
				console.error('LightMapWorker error:', e.message, e.error);
				this.isComputing = false;
			};

			this.#worker.onmessageerror = (e: MessageEvent) => {
				console.error('LightMapWorker message error:', e);
				this.isComputing = false;
			};

			return () => {
				this.#worker.terminate();
				this.texture?.dispose();
			};
		});
	}

	#updateTexture(timeIndex: number) {
		if (!this.lut) return;

		const samples = getLightMapTimeSlice(this.lut, timeIndex);

		const texture = createLightMapTexture(samples, this.lut.amounts.knot, this.lut.amounts.tube);

		untrack(() => this.texture?.dispose());
		this.texture = texture;
	}

	calculate = () => {
		this.isComputing = true;

		const sampleAmounts = { ...this.sampleAmounts };
		this.#pendingSampleAmounts = sampleAmounts;

		this.#worker.postMessage({
			aspectRatio: this.#knot.aspectRatio,
			tubeRadius: this.#knot.tubeRadius,
			orbitalElements: { ...this.#orbit.orbitalElements },
			spinAxisElements: { ...this.#orbit.spinAxisElements },
			lightMapSampleAmounts: sampleAmounts
		});
	};
}
