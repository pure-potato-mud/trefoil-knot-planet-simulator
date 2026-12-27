<script lang="ts">
	import { T, useThrelte } from '@threlte/core';
	import { ShaderMaterial, type BufferGeometry, type DataTexture } from 'three';

	interface Props {
		knotGeometry: BufferGeometry;
		lightMapTexture: DataTexture;
	}

	let { knotGeometry, lightMapTexture }: Props = $props();
	const { invalidate } = useThrelte();

	const vertexShader = /* glsl */ `
		varying vec2 vCircleU;
		varying vec2 vCircleV;

		const float TWO_PI = 6.28318530718;

		void main() {
			float angleU = uv.x * TWO_PI;
			float angleV = uv.y * TWO_PI;

			vCircleU = vec2(cos(angleU), sin(angleU));
			vCircleV = vec2(cos(angleV), sin(angleV));

			gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
		}
	`;

	const fragmentShader = /* glsl */ `
		uniform sampler2D uLightMap;
		varying vec2 vCircleU;
		varying vec2 vCircleV;

		const float TWO_PI = 6.28318530718;

		void main() {
			float u = fract(atan(vCircleU.y, vCircleU.x) / TWO_PI);
			float v = fract(atan(vCircleV.y, vCircleV.x) / TWO_PI);

			vec4 texColor = texture2D(uLightMap, vec2(u, v));
			gl_FragColor = vec4(texColor.rgb, 1.0);
		}
	`;

	const material = $derived(new ShaderMaterial({
		vertexShader,
		fragmentShader,
		uniforms: {
			uLightMap: { value: lightMapTexture }
		}
	}));

	$effect(() => {
		material.uniforms.uLightMap.value = lightMapTexture;
		invalidate();
	});

	$effect(() => {
		return () => material.dispose();
	});
</script>

<T.AmbientLight intensity={0.5} />

<T.Mesh geometry={knotGeometry} {material} dispose={false} />
