import { describe, expect, it, vi } from "vitest";
import { bindingAPI } from "../../app/src/api.ts";
import type { NativeModule } from "../../app/src/lib/GamepadCoreHost";

describe("bindingAPI", () => {
	it("binds every available native export with its signature", () => {
		const native = vi.fn();
		const cwrap = vi.fn(() => native);
		const api = bindingAPI({ cwrap, _GCH_SetCalibrationValues: vi.fn() } as unknown as NativeModule);

		expect(cwrap).toHaveBeenCalledWith("GCH_GetInputState", null, ["number", "number"]);
		expect(cwrap).toHaveBeenCalledWith("GCH_AudioSubmitSamples", "number", ["number", "number", "number", "number"]);
		expect(api.calibration).toBe(native);
		expect(api.battery).toBe(native);
	});

	it("provides a safe fallback for missing optional native functions", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
		const module = { cwrap: vi.fn(() => { throw new Error("missing"); }) } as unknown as NativeModule;
		const api = bindingAPI(module);

		expect(api.calibration).toBeUndefined();
		expect(() => api.shutdown()).not.toThrow();
		expect(warn).toHaveBeenCalledWith("[API] Função C++ não encontrada: GCH_Shutdown");
		warn.mockRestore();
	});
});
