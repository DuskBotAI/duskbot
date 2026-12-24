// A STUN server on loopback that answers Binding requests (RFC 5389) with an XOR-MAPPED-ADDRESS, so a page that is
// allowed to use WebRTC gathers a srflx candidate against it. It counts every request it sees: a blocked page sends none.
import { createSocket, type Socket } from "node:dgram";

const MAGIC = 0x2112a442;

export interface StunStub { port: number; requests: number; close(): Promise<void> }

export function bindingResponse(request: Buffer, address: string, port: number): Buffer | null {
  if (request.length < 20 || request.readUInt16BE(0) !== 0x0001 || request.readUInt32BE(4) !== MAGIC) return null;
  const octets = address.split(".").map(Number);
  if (octets.length !== 4 || octets.some((octet) => !(octet >= 0 && octet <= 255))) return null;
  const attribute = Buffer.alloc(12);
  attribute.writeUInt16BE(0x0020, 0);
  attribute.writeUInt16BE(8, 2);
  attribute.writeUInt8(0, 4);
  attribute.writeUInt8(0x01, 5);
  attribute.writeUInt16BE(port ^ (MAGIC >>> 16), 6);
  const packed = ((octets[0]! << 24) | (octets[1]! << 16) | (octets[2]! << 8) | octets[3]!) >>> 0;
  attribute.writeUInt32BE((packed ^ MAGIC) >>> 0, 8);
  const header = Buffer.alloc(20);
  header.writeUInt16BE(0x0101, 0);
  header.writeUInt16BE(attribute.length, 2);
  request.copy(header, 4, 4, 20);
  return Buffer.concat([header, attribute]);
}

/** The mapped address is a documentation address, so a gathered srflx candidate is unmistakably this stub's answer. */
export const STUN_MAPPED_ADDRESS = "203.0.113.7";

export function startStun(): Promise<StunStub> {
  const socket: Socket = createSocket("udp4");
  const stub = {
    port: 0,
    requests: 0,
    close: () => new Promise<void>((resolve) => socket.close(() => resolve())),
  };
  socket.on("message", (message, from) => {
    stub.requests += 1;
    const answer = bindingResponse(message, STUN_MAPPED_ADDRESS, from.port);
    if (answer) socket.send(answer, from.port, from.address);
  });
  return new Promise((resolve) => socket.bind(0, "127.0.0.1", () => {
    stub.port = socket.address().port;
    resolve(stub);
  }));
}
