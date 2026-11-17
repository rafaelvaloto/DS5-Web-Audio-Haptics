import { beforeEach, describe, expect, it, vi } from "vitest";
import i18n, {
	getDictionary, getLanguage, getSupportedLanguages, onLanguageChange, setLanguage, t,
} from "../../app/src/i18n/index.ts";

describe("i18n", () => {
	beforeEach(() => setLanguage("en"));

	it("changes language, notifies listeners and supports unsubscribe", () => {
		const listener = vi.fn();
		const unsubscribe = onLanguageChange(listener);
		expect(setLanguage("pt-BR")).toBe(true);
		expect(getLanguage()).toBe("pt-BR");
		expect(listener).toHaveBeenCalledWith("pt-BR");
		unsubscribe();
		setLanguage("es");
		expect(listener).toHaveBeenCalledOnce();
	});

	it("rejects unsupported locales and isolates listener errors", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
		const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
		const unsubscribe = onLanguageChange(() => { throw new Error("listener"); });
		expect(setLanguage("xx" as never)).toBe(false);
		expect(setLanguage("es")).toBe(true);
		expect(warn).toHaveBeenCalled();
		expect(error).toHaveBeenCalled();
		unsubscribe();
	});

	it("translates, interpolates, falls back and exposes metadata", () => {
		expect(t("missing.path")).toBe("missing.path");
		expect(t("missing.path", undefined, "es")).toBe("missing.path");
		const dictionary = getDictionary();
		expect(dictionary).toBe(i18n.translations.en);
		expect(getDictionary("xx" as never)).toBe(i18n.translations.en);
		expect(getSupportedLanguages().map(({ code }) => code)).toEqual(["en", "pt-BR", "es"]);
		const template = { test: "Hello {{ name }}, {{missing}}" };
		(i18n.translations.en as unknown as Record<string, unknown>).temporary = template;
		expect(t("temporary.test", { name: "DS5" })).toBe("Hello DS5, {{missing}}");
		delete (i18n.translations.en as unknown as Record<string, unknown>).temporary;
	});
});
