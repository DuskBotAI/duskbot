// Windows can refuse the adapter list; Node then throws a SystemError with no syscall or code, and the companion must
// keep running instead of exiting 1 on the next mDNS query.
import { createSocket } from "node:dgram";
import { afterEach, describe, expect, it, vi } from "vitest";

const os = vi.hoisted(() => ({ refuse: false }));
vi.mock("node:os", async (original) => {
  const real = await original<typeof import("node:os")>();
  return {
    ...real,
    networkInterfaces: () => {
      if (!os.refuse) return real.networkInterfaces();
      const error = new Error("A system error occurred: undefined returned undefined (undefined)") as Error & { code: string };
      error.name = "SystemError";
      error.code = "ERR_SYSTEM_ERROR";
      throw error;
    },
  };
});

const { interfaceTable, lanAddresses, lanInterfaces } = await import("../src/listener.ts");
const { isOnLink, MdnsResponder, TYPE } = await import("../src/mdns.ts");

afterEach(() => {
  os.refuse = false;
});

/** A PTR question for the companion's service, as a phone sends it. */
function query(name: string): Buffer {
  const labels = name.split(".").flatMap((label) => [Buffer.from([label.length]), Buffer.from(label)]);
  const header = Buffer.alloc(12);
  header.writeUInt16BE(7, 0);
  header.writeUInt16BE(1, 4);
  const tail = Buffer.alloc(4);
  tail.writeUInt16BE(TYPE.PTR, 0);
  tail.writeUInt16BE(1, 2);
  return Buffer.concat([header, ...labels, Buffer.from([0]), tail]);
}

function ask(port: number, packet: Buffer, waitMs: number): Promise<Buffer | null> {
  return new Promise((resolve, reject) => {
    const socket = createSocket("udp4");
    const timer = setTimeout(() => { socket.close(); resolve(null); }, waitMs);
    socket.on("message", (buf) => { clearTimeout(timer); socket.close(); resolve(buf); });
    socket.on("error", (error) => { clearTimeout(timer); reject(error); });
    socket.bind(0, "127.0.0.1", () => socket.send(packet, port, "127.0.0.1"));
  });
}

describe("a computer whose network adapters cannot be listed", () => {
  it("reads as having none, instead of throwing", () => {
    os.refuse = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(interfaceTable()).toEqual({});
    expect(lanAddresses()).toEqual([]);
    expect(lanInterfaces()).toEqual([]);
    expect(isOnLink("127.0.0.1")).toBe(false);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it("keeps the mDNS responder alive through a query, and answers once the adapters list again", async () => {
    const responder = new MdnsResponder({ port: 0, multicast: false });
    const service = { name: "Test computer", type: "_duskbot._tcp", host: "dusk-test.local", port: 8443, addresses: ["192.168.1.42"], txt: ["v=1"] };
    expect(await responder.advertise(service)).toBe(true);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      os.refuse = true;
      expect(await ask(responder.address()!, query("_duskbot._tcp.local"), 500)).toBeNull();
      os.refuse = false;
      expect(await ask(responder.address()!, query("_duskbot._tcp.local"), 5_000)).not.toBeNull();
    } finally {
      warn.mockRestore();
      await responder.stop();
    }
  });
});
