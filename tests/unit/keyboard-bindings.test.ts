import { beforeEach, describe, expect, it } from "vitest";
import {
	DEFAULT_GYROSCOPE_MAPPING, DEFAULT_KEYBOARD_BINDINGS, GYROSCOPE_MAPPING_STORAGE_KEY,
	KEYBOARD_BINDING_DEFINITIONS, KEYBOARD_BINDINGS_STORAGE_KEY, cloneDefaultGyroscopeMapping,
	loadGyroscopeMapping, loadKeyboardBindings, mergeKeyboardBindings, saveGyroscopeMapping,
	saveKeyboardBindings, toggleGyroscopeMapping,
} from "../../app/src/keyboard-bindings.ts";

describe("keyboard bindings", () => {
	beforeEach(() => localStorage.clear());

	it("loads defaults and merges only valid strings", () => {
		expect(loadKeyboardBindings()).toEqual(DEFAULT_KEYBOARD_BINDINGS);
		expect(mergeKeyboardBindings({ cross: "KeyX", circle: 10 as never })).toMatchObject({ cross: "KeyX", circle: "ShiftLeft" });
		localStorage.setItem(KEYBOARD_BINDINGS_STORAGE_KEY, "invalid json");
		expect(loadKeyboardBindings()).toEqual(DEFAULT_KEYBOARD_BINDINGS);
	});

	it("persists bindings and evaluates every digital state selector", () => {
		const bindings = { ...DEFAULT_KEYBOARD_BINDINGS, cross: "KeyX" };
		saveKeyboardBindings(bindings);
		expect(loadKeyboardBindings()).toEqual(bindings);
		const state = new Proxy({}, { get: () => true });
		for (const definition of KEYBOARD_BINDING_DEFINITIONS) {
			const expected = !["leftTrigger", "rightTrigger"].includes(definition.action);
			expect(definition.isPressed(state as never)).toBe(expected);
		}
	});

	it("normalizes, clones, persists and toggles gyroscope settings", () => {
		const first = cloneDefaultGyroscopeMapping();
		first.bindings.pitchUp = "KeyI";
		expect(DEFAULT_GYROSCOPE_MAPPING.bindings.pitchUp).toBe("ArrowUp");
		expect(loadGyroscopeMapping()).toEqual(DEFAULT_GYROSCOPE_MAPPING);
		localStorage.setItem(GYROSCOPE_MAPPING_STORAGE_KEY, JSON.stringify({
			enabled: true, output: "mouse", lateralAxis: "roll", gamepadStick: "left",
			bindings: { pitchUp: "KeyI" },
		}));
		expect(loadGyroscopeMapping()).toMatchObject({ enabled: true, output: "mouse", lateralAxis: "roll", gamepadStick: "left" });
		expect(loadGyroscopeMapping().bindings.pitchDown).toBe("ArrowDown");
		expect(toggleGyroscopeMapping()).toBe(false);
		const saved = loadGyroscopeMapping();
		saveGyroscopeMapping(saved);
		expect(loadGyroscopeMapping()).toEqual(saved);
		localStorage.setItem(GYROSCOPE_MAPPING_STORAGE_KEY, "{");
		expect(loadGyroscopeMapping()).toEqual(DEFAULT_GYROSCOPE_MAPPING);
	});
});
