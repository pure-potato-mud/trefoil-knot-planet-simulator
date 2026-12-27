export interface LightMapSampleAmounts {
	knot: number;
	tube: number;
	revolution: number;
	rotation: number;
}

export interface LightMapLut {
	samples: Float64Array;
	amounts: LightMapSampleAmounts;
}

export interface LightMapImges {
  images: Uint8ClampedArray[];
}