import { DataTexture, NearestFilter, NoColorSpace, RGBAFormat, UnsignedByteType } from 'three';

export function createDefaultLightMapTexture(r = 127, g = 127, b = 127, a = 255): DataTexture {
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

	for (let t = 0; t < width; ++t) {
		for (let u = 0; u < height; ++u) {
			const sampleIndex = t * height + u;
			const pixelIndex = (u * width + t) * 4;

			const value = Math.round(samples[sampleIndex] * 255);

			data[pixelIndex] = value;
			data[pixelIndex + 1] = value;
			data[pixelIndex + 2] = value;
			data[pixelIndex + 3] = 255;
		}
	}

	const texture = new DataTexture(data, width, height, RGBAFormat, UnsignedByteType);


	texture.colorSpace = NoColorSpace;
	texture.magFilter = NearestFilter;
	texture.minFilter = NearestFilter;
	texture.generateMipmaps = false;
	texture.needsUpdate = true;

	return texture;
}
