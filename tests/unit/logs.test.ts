import { beforeEach, describe, expect, it, vi } from "vitest";
import { Logger } from "../../app/src/logs.ts";

describe("Logger", () => {
	beforeEach(() => { document.body.innerHTML = '<div id="logs"></div>'; });

	it("buffers, limits, renders and clears messages", () => {
		let render: FrameRequestCallback | undefined;
		vi.stubGlobal("requestAnimationFrame", vi.fn((callback: FrameRequestCallback) => { render = callback; return 1; }));
		const logger = new Logger("logs", 2);
		logger.log("one");
		logger.log("two");
		logger.log("three");
		expect(requestAnimationFrame).toHaveBeenCalledOnce();
		render?.(0);
		expect(document.getElementById("logs")?.textContent).not.toContain("one");
		expect(document.getElementById("logs")?.textContent).toContain("two");
		logger.clear();
		expect(document.getElementById("logs")?.textContent).toBe("");
		vi.unstubAllGlobals();
	});

	it("requires an existing container", () => {
		expect(() => new Logger("missing")).toThrow("not found");
	});
});
