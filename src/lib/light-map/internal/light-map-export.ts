export function createLightMapImageData(
    samples: Float64Array,
    width: number,
    height: number
): ImageData {
    const data = new Uint8ClampedArray(width * height * 4);

    for (let i = 0; i < samples.length; ++i) {
        const value = Math.round(samples[i] * 255);
        const offset = i * 4;

        data[offset] = value;
        data[offset + 1] = value;
        data[offset + 2] = value;
        data[offset + 3] = 255;
    }

    return new ImageData(data, width, height);
}

const canvas = document.createElement('canvas');
canvas.width = width;
canvas.height = height;

const context = canvas.getContext('2d')!;
context.putImageData(imageData, 0, 0);

canvas.toBlob((blob) => {
    if (!blob) return;

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');

    anchor.href = url;
    anchor.download = 'light-map.png';
    anchor.click();

    URL.revokeObjectURL(url);
}, 'image/png');