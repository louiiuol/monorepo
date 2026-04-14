import { describe, expect, it } from "vitest";
import { createApp } from "./app";

describe("gourmy-api", () => {
  it("creates an express app instance", () => {
    const app = createApp();
    expect(typeof app.get).toBe("function");
  });


});
