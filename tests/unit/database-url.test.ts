import { describe, expect, it } from "vitest";
import { databaseUrlForPg } from "../../src/lib/database-url";

describe("databaseUrlForPg", () => {
  it("keeps Neon TLS validation explicit without changing connection details", () => {
    const input = "postgresql://owner:secret@ep-demo.example/neondb?channel_binding=require&sslmode=require";
    const output = new URL(databaseUrlForPg(input));
    expect(output.host).toBe("ep-demo.example");
    expect(output.username).toBe("owner");
    expect(output.password).toBe("secret");
    expect(output.searchParams.get("channel_binding")).toBe("require");
    expect(output.searchParams.get("sslmode")).toBe("verify-full");
  });

  it("leaves local and already verified connections unchanged", () => {
    expect(databaseUrlForPg("postgresql://localhost:5432/demo"))
      .toBe("postgresql://localhost:5432/demo");
    expect(databaseUrlForPg("postgresql://localhost/demo?sslmode=verify-full"))
      .toBe("postgresql://localhost/demo?sslmode=verify-full");
  });
});
