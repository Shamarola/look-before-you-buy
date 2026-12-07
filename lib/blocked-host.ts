/** Literal private, loopback, link-local, and other reserved hosts. Names are checked after DNS. */

function isPrivateV4(a: number, b: number): boolean {
  if (a === 10 || a === 127 || a === 0) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  return false;
}

function ipv4Bytes(text: string): [number, number, number, number] | null {
  const parts = text.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((part) => (/^\d{1,3}$/.test(part) ? Number(part) : NaN));
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return null;
  return nums as [number, number, number, number];
}

/** Eight 16-bit groups, or null when this is not an IPv6 literal. */
function parseV6(host: string): number[] | null {
  const bare = host.split("%")[0];
  if (!bare.includes(":")) return null;
  let head = bare;
  let v4: [number, number, number, number] | null = null;
  const dotted = bare.match(/^(.*:)(\d{1,3}(?:\.\d{1,3}){3})$/);
  if (dotted) {
    v4 = ipv4Bytes(dotted[2]);
    if (!v4) return null;
    head = dotted[1].replace(/:$/, "");
  }
  const halves = head.split("::");
  if (halves.length > 2) return null;
  const parseSide = (side: string): number[] | null => {
    if (!side) return [];
    const groups = side.split(":");
    if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
    return groups.map((group) => Number.parseInt(group, 16));
  };
  const left = parseSide(halves[0]);
  const right = halves.length === 2 ? parseSide(halves[1]) : [];
  if (!left || !right) return null;
  const width = v4 ? 6 : 8;
  if (halves.length === 1) {
    if (left.length !== width) return null;
  } else {
    const missing = width - left.length - right.length;
    if (missing < 1) return null;
    left.push(...Array(missing).fill(0), ...right);
  }
  if (v4) left.push((v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]);
  return left.length === 8 ? left : null;
}

function isReservedV6(groups: number[]): boolean {
  const [g0, g1, g2, g3, g4, g5, g6, g7] = groups;
  if (groups.every((group) => group === 0)) return true;
  if (groups.slice(0, 7).every((group) => group === 0) && g7 === 1) return true;
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    return isPrivateV4((g6 >> 8) & 255, g6 & 255);
  }
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0) {
    return isPrivateV4((g6 >> 8) & 255, g6 & 255);
  }
  if ((g0 & 0xfe00) === 0xfc00) return true;
  if ((g0 & 0xffc0) === 0xfe80) return true;
  if ((g0 & 0xffc0) === 0xfec0) return true;
  if ((g0 & 0xff00) === 0xff00) return true;
  if (g0 === 0x0100 && g1 === 0 && g2 === 0 && g3 === 0) return true;
  if (g0 === 0x2001 && g1 === 0x0db8) return true;
  if (g0 === 0x2002) return isPrivateV4((g1 >> 8) & 255, g1 & 255);
  return false;
}

export function isBlockedHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || host === "metadata.google.internal") {
    return true;
  }
  const v4 = host.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const a = Number(v4[1]);
    const b = Number(v4[2]);
    if ([a, b, Number(v4[3]), Number(v4[4])].some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
    return isPrivateV4(a, b);
  }
  const v6 = parseV6(host);
  if (!v6) return false;
  return isReservedV6(v6);
}
