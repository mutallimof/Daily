// @vitest-environment node
import { describe, expect, it } from "vitest";
import { withSecurityHeaders } from "../server";

describe("security headers", () => {
  it("adds them and keeps status, body and existing headers", async () => {
    const res = withSecurityHeaders(
      new Response("hi", {
        status: 201,
        headers: { "content-type": "text/plain", "X-Frame-Options": "SAMEORIGIN" },
      }),
    );
    expect(res.status).toBe(201);
    expect(await res.text()).toBe("hi");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(res.headers.get("permissions-policy")).toContain("camera=(self)");
  });
});
