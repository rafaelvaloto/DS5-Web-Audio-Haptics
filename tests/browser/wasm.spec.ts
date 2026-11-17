import { expect, test } from "@playwright/test";

test("loads the extension page and initializes the real WebAssembly module", async ({ page }) => {
	const wasmResponses: number[] = [];
	page.on("response", (response) => {
		if (response.url().endsWith("GamepadCoreHost.wasm")) wasmResponses.push(response.status());
	});

	await page.goto("/index.html");
	await page.getByRole("button", { name: /Load WASM/i }).click();

	await expect(page.getByRole("button", { name: /Load WASM/i })).toBeDisabled();
	await expect(page.getByRole("button", { name: /Connect DualSense/i })).toBeEnabled();
	expect(wasmResponses).toContain(200);
});
