import { describe, expect, it } from "vitest";

import { CLIENT_CORE_PACKAGE } from "./index";

describe("@repo/client-core", () => {
  it("exposes its entry point", () => {
    expect(CLIENT_CORE_PACKAGE).toBe("@repo/client-core");
  });
});
