import { describe, expect, it } from "vitest";
import {
	BLUETOOTH_CONNECTION_TYPE,
	DUALSHOCK4_DEVICE_TYPE,
	DUALSENSE_DEVICE_TYPE,
	DUALSENSE_EDGE_DEVICE_TYPE,
	USB_CONNECTION_TYPE,
	getSonyConnectionType,
	getSonyDeviceType,
} from "../../app/src/const.ts";

const hidDevice = (reportIds: number[]) => ({
	collections: [{ inputReports: reportIds.map((reportId) => ({ reportId })) }],
}) as HIDDevice;

describe("Sony device identification", () => {
	it("identifies supported controller models", () => {
		expect(getSonyDeviceType(0x05c4)).toBe(DUALSHOCK4_DEVICE_TYPE);
		expect(getSonyDeviceType(0x09cc)).toBe(DUALSHOCK4_DEVICE_TYPE);
		expect(getSonyDeviceType(0x0df2)).toBe(DUALSENSE_EDGE_DEVICE_TYPE);
		expect(getSonyDeviceType(0x0ce6)).toBe(DUALSENSE_DEVICE_TYPE);
	});

	it("detects USB and Bluetooth reports, including nested collections", () => {
		expect(getSonyConnectionType(hidDevice([0x01]))).toBe(USB_CONNECTION_TYPE);
		expect(getSonyConnectionType(hidDevice([0x31]))).toBe(BLUETOOTH_CONNECTION_TYPE);
		const nested = { collections: [{ children: [{ inputReports: [{ reportId: 0x11 }] }] }] } as HIDDevice;
		expect(getSonyConnectionType(nested)).toBe(BLUETOOTH_CONNECTION_TYPE);
		expect(getSonyConnectionType(hidDevice([]))).toBe(BLUETOOTH_CONNECTION_TYPE);
	});
});
