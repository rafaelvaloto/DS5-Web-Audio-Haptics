import { describe, expect, it, vi } from "vitest";
import { initializeDeviceRegistryPolicy } from "../../app/src/policies/device_registry_policy.ts";
import type { NativeModule } from "../../app/src/lib/GamepadCoreHost";

describe("initializeDeviceRegistryPolicy", () => {
	it("registers native callbacks and releases their pointers", () => {
		const registered: Array<(...args: number[]) => unknown> = [];
		const initialize = vi.fn();
		const removeFunction = vi.fn();
		const module = {
			addFunction: vi.fn((callback: (...args: number[]) => unknown) => {
				registered.push(callback);
				return 100 + registered.length;
			}),
			removeFunction,
			cwrap: vi.fn(() => initialize),
		} as unknown as NativeModule;
		const callbacks = { alloc: vi.fn(() => 42), dispatch: vi.fn(), disconnect: vi.fn() };

		const policy = initializeDeviceRegistryPolicy(module, 7, callbacks);
		expect(initialize).toHaveBeenCalledWith(7, 101, 102, 103);
		expect(registered[0]()).toBe(42);
		registered[1](9);
		registered[2](9);
		expect(callbacks.dispatch).toHaveBeenCalledWith(9);
		expect(callbacks.disconnect).toHaveBeenCalledWith(9);

		policy.dispose();
		expect(removeFunction.mock.calls).toEqual([[101], [102], [103]]);
	});

	it("rejects modules without the function table API", () => {
		expect(() => initializeDeviceRegistryPolicy({} as NativeModule, 1, {
			alloc: () => 0,
			dispatch: () => undefined,
			disconnect: () => undefined,
		})).toThrow("addFunction/removeFunction");
	});
});
