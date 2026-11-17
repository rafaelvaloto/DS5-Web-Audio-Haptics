import { afterEach, describe, expect, it, vi } from "vitest";
import { bootWasmAndPlatform } from "../../app/src/load.ts";

const moduleStub = () => {
	let pointer = 1;
	return {
		HEAPU8: new Uint8Array(64),
		addFunction: vi.fn(() => pointer++),
		removeFunction: vi.fn(),
		cwrap: vi.fn(() => vi.fn()),
	};
};

describe("bootWasmAndPlatform", () => {
	afterEach(() => { delete (globalThis as any).InitGamepadCoreHost; });

	it("uses an existing runtime factory and forwards configuration", async () => {
		const module = moduleStub();
		const factory = vi.fn(async (options) => {
			expect(options.locateFile("core.wasm")).toBe("assets/core.wasm");
			return module;
		});
		(globalThis as any).InitGamepadCoreHost = factory;
		const stdout = vi.fn();
		const stderr = vi.fn();
		const context = await bootWasmAndPlatform("assets", stdout, stderr);
		expect(context.module).toBe(module);
		expect(factory).toHaveBeenCalledWith(expect.objectContaining({ print: stdout, printErr: stderr }));
		await context.platform.dispose();
		expect(module.removeFunction).toHaveBeenCalledTimes(7);
	});

	it("loads the runtime script dynamically", async () => {
		const module = moduleStub();
		const append = vi.spyOn(document.head, "appendChild").mockImplementation((node: Node) => {
			(globalThis as any).InitGamepadCoreHost = vi.fn(async () => module);
			queueMicrotask(() => (node as HTMLScriptElement).onload?.(new Event("load")));
			return node;
		});
		await expect(bootWasmAndPlatform("lib")).resolves.toMatchObject({ module });
		expect((append.mock.calls[0][0] as HTMLScriptElement).src).toContain("lib/GamepadCoreHost.js");
		append.mockRestore();
	});

	it("reports script loading errors", async () => {
		const append = vi.spyOn(document.head, "appendChild").mockImplementation((node: Node) => {
			queueMicrotask(() => (node as HTMLScriptElement).onerror?.(new Event("error")));
			return node;
		});
		await expect(bootWasmAndPlatform("missing")).rejects.toThrow("Failed to load");
		append.mockRestore();
	});
});
