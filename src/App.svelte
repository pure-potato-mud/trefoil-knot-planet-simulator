<script lang="ts">
	import NavigationRail from './components/navigation-rail/NavigationRail.svelte';
	import Panel from './components/panels/Panel.svelte';
	import Scene from './components/scenes/Scene.svelte';

	type Language = 'zh-tw' | 'en';

	let language: Language = $state('en');

	const localeText = {
		'zh-tw': { title: '三葉結行星模擬器' },
		en: { title: 'Trefoil Knot Planet Simulator' }
	};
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
			<Panel />
		</div>
	</aside>
	<div class="viewport-3d flex-1">
		<Scene />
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
