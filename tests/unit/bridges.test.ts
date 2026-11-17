import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrowserGamepadBridge } from "../../app/src/browser-gamepad-bridge.ts";
import { BrowserKeyboardBridge } from "../../app/src/browser-keyboard-bridge.ts";
import { GYROSCOPE_MAPPING_STORAGE_KEY, KEYBOARD_BINDINGS_STORAGE_KEY } from "../../app/src/keyboard-bindings.ts";

const state = (overrides = {}) => ({
	leftAnalogX: 0.5, leftAnalogY: -0.5, rightAnalogX: 2, rightAnalogY: Number.NaN,
	leftTriggerAnalog: 0.5, rightTriggerAnalog: 2,
	bCross: true, bCircle: false, bSquare: true, bTriangle: false,
	bLeftShoulder: true, bRightShoulder: false, bShare: true, bStart: false,
	bLeftStick: true, bRightStick: false, bDpadUp: true, bDpadDown: false,
	bDpadLeft: true, bDpadRight: false, bPSButton: true,
	bLeftAnalogUp: false, bLeftAnalogDown: false, bLeftAnalogLeft: false, bLeftAnalogRight: false,
	...overrides,
});

describe("browser input bridges", () => {
	beforeEach(() => {
		localStorage.clear();
		vi.unstubAllGlobals();
	});

	const chromeMock = (readyType: string) => {
		let removedListener: ((tabId: number) => void) | undefined;
		const sendMessage = vi.fn(async (_tabId: number, message: { type: string }) =>
			message.type.endsWith("_PING") ? { type: readyType } : undefined
		);
		const mock = {
			runtime: { id: "extension-id" },
			tabs: {
				query: vi.fn(async () => [{ id: 12, title: "Game" }]),
				sendMessage,
				onRemoved: {
					addListener: vi.fn((listener: (tabId: number) => void) => { removedListener = listener; }),
					removeListener: vi.fn(),
				},
			},
		};
		vi.stubGlobal("chrome", mock);
		return { mock, sendMessage, removed: () => removedListener };
	};

	it("creates clamped gamepad reports and applies gyroscope input", () => {
		localStorage.setItem(GYROSCOPE_MAPPING_STORAGE_KEY, JSON.stringify({
			enabled: true, output: "gamepad", lateralAxis: "yaw", gamepadStick: "right", bindings: {},
		}));
		const bridge = new BrowserGamepadBridge() as any;
		const report = bridge.createReport(state(), { gyroscopeX: 0, gyroscopeY: -1, gyroscopeZ: 1 });
		expect(report.axes).toEqual([0.5, 0.5, 1, 1]);
		expect(report.buttons).toHaveLength(17);
		expect(report.buttons[0]).toBe(1);
		expect(report.buttons[7]).toBe(1);
		expect(bridge.normalizeGyroscopeAxis(0.01)).toBe(0);
		expect(bridge.normalizeGyroscopeAxis(-2)).toBe(-1);
	});

	it("creates keyboard, mouse, wheel and gyroscope reports", () => {
		localStorage.setItem(KEYBOARD_BINDINGS_STORAGE_KEY, JSON.stringify({
			cross: "MouseLeft", circle: "MouseWheelDown", square: "KeyX", leftTrigger: "MouseRight",
		}));
		localStorage.setItem(GYROSCOPE_MAPPING_STORAGE_KEY, JSON.stringify({
			enabled: true, output: "keyboard", lateralAxis: "roll", gamepadStick: "right",
			bindings: { pitchUp: "KeyI", pitchDown: "KeyK", lateralLeft: "KeyJ", lateralRight: "KeyL" },
		}));
		const bridge = new BrowserKeyboardBridge() as any;
		const report = bridge.createReport(state({ bCircle: true, leftTriggerAnalog: 0.8 }), {
			gyroscopeX: 1, gyroscopeY: 1, gyroscopeZ: 0,
		});
		expect(report.mouseButtons).toEqual(expect.arrayContaining(["MouseLeft", "MouseRight"]));
		expect(report.mouseButtonValues.MouseRight).toBe(0.8);
		expect(report.wheel).toBe(1);
		expect(report.pressed).toEqual(expect.arrayContaining(["KeyX", "KeyI", "KeyJ"]));
		expect(bridge.normalizeMouseAxis(0.01)).toBe(0);
		expect(bridge.normalizeMouseAxis(1)).toBe(18);
		expect(bridge.normalizeGyroscopeMouseAxis(1)).toBe(6);
	});

	it("tracks trigger hysteresis and suppresses unchanged empty reports", () => {
		const bridge = new BrowserKeyboardBridge() as any;
		expect(bridge.getTriggerPressedState("leftTrigger", 0.02)).toBe(true);
		expect(bridge.getTriggerPressedState("leftTrigger", 0.015)).toBe(true);
		expect(bridge.getTriggerPressedState("leftTrigger", 0.005)).toBe(false);
		expect(bridge.getMouseButtonValue("leftTrigger", state({ leftTriggerAnalog: -2 }))).toBe(0);
		expect(bridge.getMouseButtonValue("rightTrigger", state({ rightTriggerAnalog: 3 }))).toBe(1);
		expect(bridge.getMouseButtonValue("cross", state())).toBe(1);
	});

	it("connects, sends, resets and disconnects the gamepad relay", async () => {
		const { mock, sendMessage, removed } = chromeMock("DS5_GAMEPAD_READY");
		const status = vi.fn();
		const bridge = new BrowserGamepadBridge();
		bridge.setStatusListener(status);
		await bridge.connect();
		expect(bridge.isConnected()).toBe(true);
		expect(status).toHaveBeenCalledWith("connected", "Game");
		bridge.send(state() as never);
		bridge.reset();
		expect(sendMessage).toHaveBeenCalledWith(12, expect.objectContaining({ type: "DS5_GAMEPAD_STATE" }));
		removed()?.(99);
		expect(bridge.isConnected()).toBe(true);
		removed()?.(12);
		expect(bridge.isConnected()).toBe(false);
		await bridge.connect();
		bridge.disconnect();
		expect(mock.tabs.onRemoved.removeListener).toHaveBeenCalled();
		expect(sendMessage).toHaveBeenCalledWith(12, { type: "DS5_GAMEPAD_DISCONNECT" });
	});

	it("connects, sends, resets and disconnects the keyboard relay", async () => {
		const { sendMessage, removed } = chromeMock("DS5_KEYBOARD_READY");
		const status = vi.fn();
		const bridge = new BrowserKeyboardBridge();
		bridge.setStatusListener(status);
		await bridge.connect();
		expect(bridge.isConnected()).toBe(true);
		bridge.send(state({ bCross: true }) as never);
		bridge.reset();
		expect(sendMessage).toHaveBeenCalledWith(12, expect.objectContaining({ type: "DS5_KEYBOARD_STATE" }));
		removed()?.(12);
		expect(bridge.isConnected()).toBe(false);
		expect(status).toHaveBeenCalledWith("disconnected");
		await bridge.connect();
		bridge.disconnect(false);
		expect(sendMessage).toHaveBeenCalledWith(12, { type: "DS5_KEYBOARD_DISCONNECT" });
	});

	it("reports unavailable extension APIs and missing active tabs", async () => {
		vi.stubGlobal("chrome", undefined);
		const gamepadStatus = vi.fn();
		const gamepad = new BrowserGamepadBridge();
		gamepad.setStatusListener(gamepadStatus);
		await expect(gamepad.connect()).rejects.toThrow("installed browser extension");
		expect(gamepadStatus).toHaveBeenCalledWith("error", expect.any(String));

		const { mock } = chromeMock("unused");
		mock.tabs.query.mockResolvedValueOnce([] as never);
		const keyboard = new BrowserKeyboardBridge();
		await expect(keyboard.connect()).rejects.toThrow("No active game tab");
	});
});
