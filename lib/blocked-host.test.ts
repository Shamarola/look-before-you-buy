import { describe, expect, it } from "vitest";
import { isBlockedHost } from "./blocked-host";
import { rasterContentType } from "./remote-image";

describe("isBlockedHost IPv6", () => {
  it("blocks mapped private IPv4, ULA, link-local, loopback, and other reserved ranges", () => {
    expect(isBlockedHost("::ffff:127.0.0.1")).toBe(true);
    expect(isBlockedHost("::ffff:10.1.2.3")).toBe(true);
    expect(isBlockedHost("::ffff:192.168.1.1")).toBe(true);
    expect(isBlockedHost("::ffff:7f00:1")).toBe(true);
    expect(isBlockedHost("fd00:ec2::254")).toBe(true);
    expect(isBlockedHost("fc00::1")).toBe(true);
    expect(isBlockedHost("fe80::1")).toBe(true);
    expect(isBlockedHost("::")).toBe(true);
    expect(isBlockedHost("::1")).toBe(true);
    expect(isBlockedHost("ff02::1")).toBe(true);
    expect(isBlockedHost("2001:db8::1")).toBe(true);
  });

  it("allows a public IPv6 address and a public IPv4-mapped address", () => {
    expect(isBlockedHost("2001:4860:4860::8888")).toBe(false);
    expect(isBlockedHost("::ffff:8.8.8.8")).toBe(false);
    expect(isBlockedHost("1.1.1.1")).toBe(false);
  });
});

describe("rasterContentType", () => {
  it("allows raster images and rejects svg and other types", () => {
    expect(rasterContentType("image/png")).toBe("image/png");
    expect(rasterContentType("image/jpeg; charset=binary")).toBe("image/jpeg");
    expect(rasterContentType("image/webp")).toBe("image/webp");
    expect(rasterContentType("image/gif")).toBe("image/gif");
    expect(rasterContentType("image/avif")).toBe("image/avif");
    expect(rasterContentType("image/svg+xml")).toBeNull();
    expect(rasterContentType("text/html")).toBeNull();
    expect(rasterContentType("image/bmp")).toBeNull();
  });
});
