import { DataTexture, RGBAFormat, UnsignedByteType } from 'three';

export function createDefaultLightMapTexture(r = 0, g = 0, b = 0, a = 255): DataTexture {
	const data = new Uint8Array([r, g, b, a]);
	const texture = new DataTexture(data, 1, 1, RGBAFormat, UnsignedByteType);
	texture.needsUpdate = true;
	return texture;
}

export function createLightMapTexture(
	samples: Float64Array,
	width: number,
	height: number
): DataTexture {
	const data = new Uint8Array(width * height * 4);

    const len = samples.length;
	for (let i = 0; i < len; ++i) {
		// for (let j = 0; j < width; ++j) {
			// const baseSample = i * width + j;
			// const baseData = i * width + j;
			const value = Math.round(samples[i] * 255);
			const offset = i * 4;

			data[offset] = value;
			data[offset + 1] = value;
			data[offset + 2] = value;
			data[offset + 3] = 255;
		// }
	}

	const texture = new DataTexture(data, width, height, RGBAFormat, UnsignedByteType);

	texture.needsUpdate = true;

	return texture;
}
