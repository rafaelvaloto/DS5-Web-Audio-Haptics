import { beforeEach, describe, expect, it, vi } from "vitest";

describe("options page", () => {
	beforeEach(() => {
		vi.resetModules();
		localStorage.clear();
		document.body.innerHTML = `
			<button id="btn-request-options"></button>
			<div id="status"></div><div id="authorized"></div><div id="wasm-status"></div>`;
	});

	it("requests WebHID access, stores devices and notifies the extension", async () => {
		const postMessage = vi.fn();
		vi.stubGlobal("BroadcastChannel", class { postMessage = postMessage; close() {} });
		const requestDevice = vi.fn(async () => [{ productName: "DualSense" }]);
		Object.defineProperty(navigator, "hid", { configurable: true, value: { requestDevice } });

		await import("../../app/src/options.ts");
		document.dispatchEvent(new Event("DOMContentLoaded"));
		document.getElementById("btn-request-options")?.click();
		await vi.waitFor(() => expect(requestDevice).toHaveBeenCalledOnce());
		await vi.waitFor(() => expect(postMessage).toHaveBeenCalledWith({ type: "DEVICE_AUTHORIZED" }));
		expect(document.getElementById("authorized")?.textContent).toBe("DualSense");
		expect(document.getElementById("status")?.dataset.i18n).toBe("options.authorizedSuccess");
		expect(JSON.parse(localStorage.getItem("dualsense_authorized_devices") ?? "[]")).toHaveLength(1);
	});
});
