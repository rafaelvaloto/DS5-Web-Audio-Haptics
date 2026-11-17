import { createWriteStream, mkdirSync, rmSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { ZipArchive } from "archiver";

const outputPath = resolve("artifacts/ds5-web-audio-haptics-extension.zip");
mkdirSync(dirname(outputPath), { recursive: true });
rmSync(outputPath, { force: true });

const output = createWriteStream(outputPath);
const archive = new ZipArchive({ zlib: { level: 9 } });

const completed = new Promise((resolvePromise, reject) => {
	output.on("close", resolvePromise);
	output.on("error", reject);
	archive.on("error", reject);
});

archive.pipe(output);
archive.glob("**/*", {
	cwd: "app",
	ignore: ["src/**", "tsconfig.json"],
	dot: false,
});
await archive.finalize();
await completed;

console.log(`Extension package created: ${outputPath} (${archive.pointer()} bytes)`);
