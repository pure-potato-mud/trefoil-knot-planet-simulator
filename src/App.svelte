<script lang="ts">
	import Workspace from './components/workspace/Workspace.svelte';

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
<Workspace />

<style>
	header {
		height: 60px;
		align-items: center;
		padding: 0 15px;
	}
</style>
