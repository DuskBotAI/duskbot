import { describe, expect, it } from "vitest";
import { ApiError } from "./api";
import { readFirstChat } from "./startup-reads";

const CHAT = { bots: [{ id: "bot-7" }] };

/** A server that answers `GET /api/boot` with `bootStatus` and the chat snapshot alone with CHAT; `asked` lists the reads. */
function server(bootStatus: number) {
  const asked: string[] = [];
  const read = async <T,>(path: string): Promise<T> => {
    asked.push(path);
    if (path.startsWith("/api/boot")) throw new ApiError(`boot ${bootStatus}`, bootStatus);
    if (path.startsWith("/api/bots?")) return CHAT as T;
    throw new Error(`unexpected ${path}`);
  };
  return { asked, read };
}

describe("readFirstChat", () => {
  it.each([404, 403])("reads the chat alone when an older server answers the boot read %i", async (status) => {
    const { asked, read } = server(status);
    expect(await readFirstChat("bot-7", read)).toEqual({ chat: CHAT });
    expect(asked).toEqual([expect.stringMatching(/^\/api\/boot\?/), "/api/bots?messages=200&selected=bot-7"]);
  });

  it("does not read the chat alone when the boot read fails for any other reason", async () => {
    const { asked, read } = server(500);
    expect(await readFirstChat("bot-7", read)).toBeNull();
    expect(asked).toHaveLength(1);
  });
});
