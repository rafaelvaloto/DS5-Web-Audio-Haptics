import { describe, expect, it, vi } from "vitest";
import { initializeWebHidPlatformBridge } from "../../app/src/platform/web_hid_platform.ts";
import type { NativeModule } from "../../app/src/lib/GamepadCoreHost";

describe("WebHID platform bridge", () => {
	it("registers callbacks and handles reads, writes, invalidation and disposal", async () => {
		const heap = new Uint8Array(256);
		const functions = new Map<number, (...args: any[]) => any>();
		let pointer = 10;
		let nativePointers: number[] = [];
		const module = {
			HEAPU8: heap,
			addFunction: vi.fn((callback: (...args: any[]) => any) => {
				functions.set(pointer, callback);
				return pointer++;
			}),
			removeFunction: vi.fn(),
			cwrap: vi.fn(() => (...args: number[]) => { nativePointers = args; }),
		} as unknown as NativeModule;
		const device = {
			opened: true,
			sendReport: vi.fn(() => Promise.resolve()),
			close: vi.fn(() => Promise.resolve()),
			removeEventListener: vi.fn(),
		};
		const descriptor = {
			handleId: 7,
			device,
			lastInputPacket: new Uint8Array([1, 2, 3]),
			inputListener: vi.fn(),
		} as any;

		const bridge = await initializeWebHidPlatformBridge(module);
		expect(nativePointers).toHaveLength(7);
		await bridge.registerManually(descriptor);
		const [read, write, detect, create, invalidate, configure, process] = nativePointers.map((ptr) => functions.get(ptr)!);

		expect(read(7n, 20, 3, 40)).toBe(1);
		expect([...heap.slice(20, 23)]).toEqual([1, 2, 3]);
		expect(new DataView(heap.buffer).getInt32(40, true)).toBe(3);
		expect(read(0, 20, 3, 40)).toBe(0);
		expect(read(99, 20, 3, 40)).toBe(1);

		heap.set([5, 8, 9], 60);
		expect(write(7, 60, 3, 80)).toBe(1);
		expect(device.sendReport).toHaveBeenCalledWith(5, expect.any(Uint8Array));
		expect(new DataView(heap.buffer).getUint32(80, true)).toBe(3);
		expect(write(99, 60, 3, 0)).toBe(0);
		expect(detect(0, 10)).toBe(0);
		expect(create(0)).toBe(1);
		expect(configure()).toBe(1);
		expect(process()).toBeUndefined();

		invalidate(7n);
		expect(descriptor.handleId).toBe(0);
		expect(device.removeEventListener).toHaveBeenCalled();
		invalidate(7);
		await bridge.registerManually({ ...descriptor, handleId: 8, inputListener: vi.fn() });
		await bridge.dispose();
		expect(module.removeFunction).toHaveBeenCalledTimes(7);
		expect(device.close).toHaveBeenCalled();
	});

	it("rejects modules without a function table", async () => {
		await expect(initializeWebHidPlatformBridge({} as NativeModule)).rejects.toThrow("addFunction/removeFunction");
	});
});
