import { describe, expect, it, vi } from "vitest";
import { sendClearing } from "./native-glass";

describe("the page's answer to each native press that sent the field's words", () => {
  it("is took once its field shows the send emptied", () => {
    const answer = vi.fn();
    const sends = sendClearing(answer);
    sends.tapped("plan my week", 0, 3, 7);
    expect(sends.taken("plan my week", 10)).toBeNull();
    expect(answer).not.toHaveBeenCalled();
    expect(sends.taken("", 20)).not.toBeNull();
    expect(answer).toHaveBeenCalledWith(7, true);
  });

  it("is refused when the page did not take it, and only then", () => {
    const answer = vi.fn();
    const sends = sendClearing(answer);
    sends.tapped("plan my week", 0, 3, 7);
    sends.taken("plan my week", 900);
    expect(answer, "a page still taking it is waited for").not.toHaveBeenCalled();
    sends.taken("plan my week", 1_200);
    expect(answer).toHaveBeenCalledWith(7, false);
    expect(answer).toHaveBeenCalledTimes(1);
  });

  it("is refused at once when the page has no control to take the press", () => {
    const answer = vi.fn();
    const sends = sendClearing(answer);
    sends.tapped("plan my week", 0, 3, 7);
    sends.refused();
    expect(answer).toHaveBeenCalledWith(7, false);
  });

  it("names each press's own flight: a second press never answers for the first", () => {
    const answer = vi.fn();
    const sends = sendClearing(answer);
    sends.tapped("first", 0, 1, 1);
    sends.taken("", 5);
    sends.tapped("second", 10, 2, 2);
    sends.taken("", 15);
    expect(answer.mock.calls).toEqual([[1, true], [2, true]]);
  });
});
