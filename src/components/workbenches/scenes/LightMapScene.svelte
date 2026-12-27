<script lang="ts">
	import { T } from '@threlte/core';
	import type { BufferGeometry, DataTexture } from 'three';

	interface Props {
		knotGeometry: BufferGeometry;
		lightMapTexture: DataTexture;
	}

	let { knotGeometry, lightMapTexture }: Props = $props();

	const vertexShader = /* glsl */ `
		varying vec2 vCircleU;
		varying vec2 vCircleV;

		const float TWO_PI = 6.28318530718;

		void main() {
			// 將週期性的 UV [0, 1) 映射到單位圓上，消除 0 與 1 的數值斷層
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
			// 利用 atan(y, x) 將插值後的圓周向量無縫還原回 [0.0, 1.0)
			// fract() 會把 atan 回傳的 [-π, π] 自動轉換成平滑循環的 [0.0, 1.0)
			float u = fract(atan(vCircleU.y, vCircleU.x) / TWO_PI);
			float v = fract(atan(vCircleV.y, vCircleV.x) / TWO_PI);

			vec4 texColor = texture2D(uLightMap, vec2(u, v));
			gl_FragColor = vec4(texColor.rgb, 1.0);
		}
	`;
</script>

<T.AmbientLight intensity={0.5} />

<T.Mesh geometry={knotGeometry} dispose={false}>
	<T.ShaderMaterial
		{vertexShader}
		{fragmentShader}
		uniforms={{
			uLightMap: { value: lightMapTexture }
		}}
		uniforms.uLightMap.value={lightMapTexture}
	/>
</T.Mesh>
