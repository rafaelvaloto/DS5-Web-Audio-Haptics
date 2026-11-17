import { beforeEach, describe, expect, it, vi } from "vitest";
import { DualSenseSocketBridge } from "../../app/src/wsocket.ts";

class FakeWebSocket {
	static OPEN = 1;
	static CLOSED = 3;
	readyState = 0;
	listeners = new Map<string, Array<() => void>>();
	sent: ArrayBuffer[] = [];
	closed = false;
	constructor(public url: string) {}
	addEventListener(type: string, callback: () => void) {
		this.listeners.set(type, [...(this.listeners.get(type) ?? []), callback]);
	}
	emit(type: string) { for (const callback of this.listeners.get(type) ?? []) callback(); }
	send(buffer: ArrayBuffer) { this.sent.push(buffer); }
	close() { this.closed = true; this.readyState = FakeWebSocket.CLOSED; }
}

const fullState = (value = true) => ({
	bDpadUp: value, bDpadDown: value, bDpadLeft: value, bDpadRight: value,
	bStart: value, bShare: value, bLeftStick: value, bRightStick: value,
	bLeftShoulder: value, bRightShoulder: value, bPSButton: value,
	bCross: value, bCircle: value, bSquare: value, bTriangle: value,
	leftTriggerAnalog: 2, rightTriggerAnalog: -1,
	leftAnalogX: 2, leftAnalogY: -2, rightAnalogX: 0.5, rightAnalogY: -0.5,
}) as any;

describe("DualSenseSocketBridge", () => {
	beforeEach(() => vi.stubGlobal("WebSocket", FakeWebSocket));

	it("connects, serializes controller state and disconnects", () => {
		const statuses = vi.fn();
		const bridge = new DualSenseSocketBridge();
		bridge.setStatusListener(statuses);
		bridge.connect(" ws://game:1234 ");
		const socket = (bridge as any).socket as FakeWebSocket;
		expect(socket.url).toBe("ws://game:1234");
		expect(statuses).toHaveBeenCalledWith("connecting");
		socket.readyState = FakeWebSocket.OPEN;
		socket.emit("open");
		expect(bridge.isConnected()).toBe(true);
		bridge.send(fullState());
		expect(socket.sent).toHaveLength(1);
		const view = new DataView(socket.sent[0]);
		expect(view.getUint16(0, true)).toBe(0xf7ff);
		expect(view.getUint8(2)).toBe(255);
		expect(view.getUint8(3)).toBe(0);
		expect(view.getInt16(4, true)).toBe(32767);
		expect(view.getInt16(6, true)).toBe(-32768);
		bridge.close();
		expect(socket.closed).toBe(true);
		expect(bridge.isConnected()).toBe(false);
	});

	it("reports socket errors and close events", () => {
		const statuses = vi.fn();
		const bridge = new DualSenseSocketBridge();
		bridge.setStatusListener(statuses);
		bridge.connect(" ");
		const socket = (bridge as any).socket as FakeWebSocket;
		socket.emit("error");
		socket.emit("close");
		expect(statuses).toHaveBeenCalledWith("error", expect.stringContaining("localhost"));
		expect(statuses).toHaveBeenCalledWith("disconnected");
		bridge.send(fullState(false));
		expect(socket.sent).toHaveLength(0);
	});

	it("handles browsers without WebSocket support", () => {
		vi.stubGlobal("WebSocket", undefined);
		const status = vi.fn();
		const bridge = new DualSenseSocketBridge();
		bridge.setStatusListener(status);
		bridge.connect();
		expect(status).toHaveBeenCalledWith("error", expect.stringContaining("not supported"));
	});
});
