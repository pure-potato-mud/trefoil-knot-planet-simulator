<script lang="ts">
	import { Canvas, T } from '@threlte/core';
	import NavigationRail from './components/navigation-rail/NavigationRail.svelte';
	import KnotPanel from './components/panels/KnotPanel.svelte';
	import KnotScene from './components/scenes/KnotScene.svelte';
	import { KnotWorkbench } from './knot.svelte';
	import { OrbitControls } from '@threlte/extras';

	type Language = 'zh-tw' | 'en';

	let language: Language = $state('en');

	const localeText = {
		'zh-tw': { title: '三葉結行星模擬器' },
		en: { title: 'Trefoil Knot Planet Simulator' }
	};

	const knot = new KnotWorkbench();

	const formatter = Intl.NumberFormat(undefined, {
		maximumFractionDigits: 9,
		useGrouping: false
	});
	const formatterGrouping = Intl.NumberFormat(undefined, {
		maximumFractionDigits: 9,
		useGrouping: true
	});

	function format(x: number): string {
		return formatter.format(x);
	}
	function formatGrouping(x: number): string {
		return formatterGrouping.format(x);
	}
</script>

<header class="flex-row bottom-border">
	<h1 class="flex-1">{localeText[language].title}</h1>
	<button
		type="button"
		class="style-1"
		onclick={() => {
			if (language === 'en') {
				language = 'zh-tw';
			} else {
				language = 'en';
			}
		}}
	>
		中/en
	</button>
</header>
<main class="workspace flex-1 flex-row">
	<aside class="flex-row right-border">
		<NavigationRail />
		<div class="panel flex-1">
			<KnotPanel
				bind:aspectRatio={knot.aspectRatio}
				bind:tubeRadius={knot.tubeRadius}
				onReset={knot.onReset}
				{format}
				{formatGrouping}
			/>
		</div>
	</aside>
	<div class="viewport-3d flex-1">
		<Canvas>
			<T.PerspectiveCamera makeDefault up={[0, 0, 1]} position={[2.5, 2.5, 2]} fov={60}>
				<T.DirectionalLight position={[-1, 2, -1]} intensity={2} />
				<OrbitControls
					enableRotate
					enableZoom
					enablePan={false}
					enableDamping
					dampingFactor={0.05}
					minDistance={2}
					maxDistance={30}
				/>
			</T.PerspectiveCamera>
			<KnotScene
				knotGeometry={knot.geometry}
				onready={(fn: () => void) => (knot.sceneTrigger = fn)}
			/>
		</Canvas>
	</div>
</main>

<style>
	header {
		height: 60px;
		align-items: center;
		padding: 0 15px;
	}

	aside {
		width: 36%;
	}

	div.panel {
		overflow-y: scroll;
	}

	div.viewport-3d {
		min-width: 0;
		min-height: 0;
	}
</style>
