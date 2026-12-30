import { describe, expect, it } from "vitest";
import { POST } from "@/app/api/v1/designs/validate/route";

describe("POST /api/v1/designs/validate", () => {
  it("returns 422 for an out-of-area design", async () => {
    const response = await POST(
      new Request("http://localhost/api/v1/designs/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productSlug: "race-event-numbers",
          design: {
            schema: 1,
            trim: { w: 210, h: 148, shape: "rect" },
            background: { colour: "#FFFFFF" },
            elements: [
              {
                id: "number",
                name: "Number",
                type: "text",
                text: "7",
                x: 1,
                y: 1,
                w: 40,
                h: 20,
                rotation: 0,
                fontId: "jost-bold",
                colour: "#16191A",
                align: "centre",
                fit: {
                  minPt: 60,
                  maxPt: 400,
                  tracking: 0,
                  minTracking: -0.04,
                },
              },
            ],
          },
        }),
      }),
    );
    expect(response.status).toBe(422);
    const body = (await response.json()) as {
      error: { code: string; details: { elementId: string }[] };
    };
    expect(body.error.code).toBe("INVALID_DESIGN");
    expect(body.error.details[0]?.elementId).toBe("number");
  });
});
