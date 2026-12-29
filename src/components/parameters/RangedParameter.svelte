<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import ParameterName from './ParameterName.svelte';

	interface BaseProps {
		disabled: boolean;
		name: string;
		children?: Snippet;
		value: number;
		ranges: {
			sliderMin: number;
			sliderMax: number;
			inputMin: number;
			inputMax: number;
		};
		formatter: (x: number) => string;
		onValueChange?: (value: number) => void;
		validateValue?: (x: number) => string;
	}

	type ScaleCondProps =
		| { scale: 'linear' }
		| { scale: 'logarithmic' }
		| {
				scale: 'custom';
				fromSliderValue: (x: number) => number;
				toSliderValue: (x: number) => number;
		  };
	type NumberTypeCondProps =
		{ scale: 'linear-integer' } | ({ sliderStep: number } & ScaleCondProps);

	type Props = BaseProps & NumberTypeCondProps;

	let {
		disabled,
		name,
		children,
		value = $bindable(),
		ranges,
		formatter,
		onValueChange,
		validateValue,
		...restProps
	}: Props = $props();
	const { sliderMin: min, sliderMax: max, inputMin, inputMax } = $derived(ranges);
	const { scale, step, fromSliderValue, toSliderValue } = $derived.by(() => {
		const scale = restProps.scale;
		switch (restProps.scale) {
			case 'linear-integer': {
				return {
					scale,
					step: 1,
					fromSliderValue: (x: number) => Math.floor(x),
					toSliderValue: (x: number) => Math.floor(x)
				};
			}
			case 'linear': {
				return {
					scale,
					step: restProps.sliderStep,
					fromSliderValue: (x: number) => x,
					toSliderValue: (x: number) => x
				};
			}
			case 'logarithmic': {
				return {
					scale,
					step: restProps.sliderStep,
					fromSliderValue: (x: number) => Math.pow(10, x),
					toSliderValue: (x: number) => Math.log10(x)
				};
			}
			case 'custom': {
				return {
					scale,
					step: restProps.sliderStep,
					fromSliderValue: restProps.fromSliderValue,
					toSliderValue: restProps.toSliderValue
				};
			}
		}
	});
	const minValue = $derived(fromSliderValue(inputMin));
	const maxValue = $derived(fromSliderValue(inputMax));

	let inputEl: HTMLInputElement | undefined = $state();
	let inputValue = $state(untrack(() => String(value)));
	let inputError = $state('');

	$effect(() => {
		inputValue = String(value);
		inputError = '';
	});

	function handleOnSubmit(e: Event) {
		e.preventDefault();
		applyInput();
		if (inputError === '') {
			inputEl?.blur();
		}
	}

	function applyInput() {
		const next = Number(inputValue);

		if (inputValue.trim() === '' || !Number.isFinite(next)) {
			inputError = 'Please enter a valid number.';
			return;
		}

		if (scale === 'linear-integer' && !Number.isInteger(next)) {
			inputError = 'Please enter a integer.';
			return;
		}

		if (scale === 'logarithmic' && next <= 0) {
			inputError = 'Value must be greater than zero.';
			return;
		}

		const customValidateResult = validateValue?.(next) ?? '';
		if (customValidateResult !== '') {
			inputError = customValidateResult;
			return;
		}

		if (next < minValue || next > maxValue) {
			inputError = `Value must be between ${minValue} and ${maxValue}.`;
			return;
		}

		value = next;
		inputValue = String(next);
		inputError = '';
		onValueChange?.(next);
	}
</script>

{#snippet rangedHeader()}
	<span>
		allowed range: [{formatter(minValue)} ~ {formatter(maxValue)}]
	</span>
	<br />

	{@render children?.()}
{/snippet}

<div class="ranged-parameter-box flex-column">
	<ParameterName label={{ name, children: rangedHeader }}>
		<span class="flex-1 font-mono text-align-bottom">{formatter(value)}</span>
	</ParameterName>
	<input
		{disabled}
		type="range"
		{min}
		{max}
		{step}
		bind:value={
			() => toSliderValue(value),
			(v) => {
				value = fromSliderValue(v);
				onValueChange?.(value);
			}
		}
	/>
	<form class="flex-row" onsubmit={handleOnSubmit}>
		<input
			{disabled}
			bind:this={inputEl}
			type="text"
			inputmode="decimal"
			class="flex-1"
			bind:value={inputValue}
		/>
		<button {disabled} type="submit" class="style-2">submit</button>
	</form>
</div>
<div class="error">{inputError}</div>

<style>
	button {
		margin: 0 0 0 10px;
	}

	.error {
		height: 1lh;
		color: #d33;
	}
</style>
