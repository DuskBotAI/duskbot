import { describe, expect, it } from "vitest";

import { isLoopback } from "../provider-key-check.ts";
import { CerebrasDriver } from "./cerebras.ts";
import { GreenferenceDriver } from "./greenference.ts";
import { GroqDriver } from "./groq.ts";
import { MetaDriver } from "./meta.ts";
import { MistralDriver } from "./mistral.ts";

/** The hosted drivers that take their key over the wire. Their rule is the same one the key check uses: https, or
 * plain http to this machine. */
const drivers = [
  { name: "Mistral", decode: MistralDriver.decodeConfig },
  { name: "Groq", decode: GroqDriver.decodeConfig },
  { name: "Cerebras", decode: CerebrasDriver.decodeConfig },
  { name: "Meta", decode: MetaDriver.decodeConfig },
  { name: "Greenference", decode: GreenferenceDriver.decodeConfig },
];

describe("the hosted drivers' key transport", () => {
  it("takes the key only over https, or plain http to this machine", () => {
    for (const { name, decode } of drivers) {
      expect(() => decode({ url: "http://gateway.example.test/v1" }), name).toThrow("requires HTTPS");
      expect(decode({ url: "https://gateway.example.test/v1" }).url, name).toBe("https://gateway.example.test/v1");
      expect(decode({ url: "http://127.0.0.1:11434/v1" }).url, name).toBe("http://127.0.0.1:11434/v1");
      expect(decode({ url: "http://localhost:8080/v1" }).url, name).toBe("http://localhost:8080/v1");
    }
  });

  it("takes the key to this machine over plain http however the address is written", () => {
    // The rule is "this machine", so every way of naming it counts. The key check already knows how to read a
    // hostname; the drivers answer the same question and must agree with it.
    for (const host of ["127.0.0.2", "127.1.2.3", "[::1]"]) {
      expect(isLoopback(host), host).toBe(true);
      for (const { name, decode } of drivers) {
        expect(decode({ url: `http://${host}:8080/v1` }).url, `${name} ${host}`).toBe(`http://${host}:8080/v1`);
      }
    }
  });
});
