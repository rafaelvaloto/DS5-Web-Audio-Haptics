import { beforeEach, describe, expect, it, vi } from "vitest";
import i18n from "../../app/src/i18n/index.ts";
import { initTranslations, updateDOMTranslations } from "../../app/src/i18n-init.ts";

describe("translation DOM integration", () => {
	beforeEach(() => {
		localStorage.clear();
		document.body.innerHTML = `
			<span data-i18n="options.none"></span>
			<input data-i18n-placeholder="options.none">
			<select id="sel-language"><option value="en">English</option><option value="es">Español</option></select>`;
		i18n.setLanguage("en");
	});

	it("updates translated content and placeholders", () => {
		updateDOMTranslations();
		expect(document.querySelector("span")?.innerHTML).toBe(i18n.t("options.none"));
		expect((document.querySelector("input") as HTMLInputElement).placeholder).toBe(i18n.t("options.none"));
	});

	it("restores a saved language and reacts to selection changes", () => {
		localStorage.setItem("dualsense_lang", "es");
		initTranslations();
		const select = document.getElementById("sel-language") as HTMLSelectElement;
		expect(select.value).toBe("es");
		select.value = "en";
		select.dispatchEvent(new Event("change"));
		expect(i18n.getLanguage()).toBe("en");
		expect(localStorage.getItem("dualsense_lang")).toBe("en");
	});

	it("selects a language from browser preferences", () => {
		vi.spyOn(window.navigator, "language", "get").mockReturnValue("pt-BR");
		initTranslations();
		expect(i18n.getLanguage()).toBe("pt-BR");
	});
});
