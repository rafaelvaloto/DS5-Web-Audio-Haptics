import { beforeEach, describe, expect, it, vi } from "vitest";

describe("extension message relays", () => {
	beforeEach(() => vi.resetModules());

	it.each([
		["gamepad-relay", "DS5_GAMEPAD_PING", "DS5_GAMEPAD_READY", "DS5_GAMEPAD_STATE"],
		["keyboard-relay", "DS5_KEYBOARD_PING", "DS5_KEYBOARD_READY", "DS5_KEYBOARD_STATE"],
	])("relays %s messages to the page", async (moduleName, ping, ready, stateType) => {
		let listener: (message: unknown, sender: unknown, response: (value: unknown) => void) => void = () => undefined;
		vi.stubGlobal("chrome", {
			runtime: { onMessage: { addListener: vi.fn((callback) => { listener = callback; }) } },
		});
		const postMessage = vi.spyOn(window, "postMessage").mockImplementation(() => undefined);
		await import(`../../app/src/${moduleName}.ts`);
		const response = vi.fn();
		listener({ type: ping }, {}, response);
		expect(response).toHaveBeenCalledWith({ type: ready });
		listener({ type: stateType, report: {} }, {}, response);
		expect(postMessage).toHaveBeenCalledWith(expect.objectContaining({ source: "DS5_EXTENSION", type: stateType }), "*");
		listener({ type: "IGNORED" }, {}, response);
		listener(null, {}, response);
		postMessage.mockRestore();
	});
});
