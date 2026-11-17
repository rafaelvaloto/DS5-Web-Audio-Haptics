import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "jsdom",
		include: ["tests/unit/**/*.test.ts"],
		coverage: {
			provider: "v8",
			reporter: ["text", "json-summary", "html"],
			reportsDirectory: "coverage",
			include: ["app/src/**/*.ts"],
			exclude: ["app/src/lib/**"],
			thresholds: {
				statements: 30,
				lines: 30,
			},
		},
	},
});
