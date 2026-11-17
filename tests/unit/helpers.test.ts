import { describe, expect, it, vi } from "vitest";
import { debounce, hexToRgb } from "../../app/src/helpers.ts";

describe("hexToRgb", () => {
	it("converts long and shorthand colors", () => {
		expect(hexToRgb("#00ccff")).toEqual({ r: 0, g: 204, b: 255 });
		expect(hexToRgb("#0cf")).toEqual({ r: 0, g: 204, b: 255 });
	});
});

describe("debounce", () => {
	it("only invokes the most recent call after the delay", () => {
		vi.useFakeTimers();
		const callback = vi.fn();
		const debounced = debounce(callback, 100);

		debounced("first");
		debounced("last");
		vi.advanceTimersByTime(99);
		expect(callback).not.toHaveBeenCalled();
		vi.advanceTimersByTime(1);
		expect(callback).toHaveBeenCalledOnce();
		expect(callback).toHaveBeenCalledWith("last");
		vi.useRealTimers();
	});
});
