export interface MailmapEntry {
  canonicalName: string | null;
  canonicalEmail: string | null;
  aliasName: string | null;
  aliasEmail: string | null;
}

export interface BlameIdentity {
  login: string;
  name: string;
  email: string;
}

export interface ResolvedIdentity {
  key: string;
  unresolved: boolean;
}

const MAILMAP_LINE =
  /^(?:([^<]+?)\s+)?(?:<([^>]+)>)?(?:\s+([^<]+?))?(?:\s+<([^>]+)>)?\s*$/;

export function parseMailmap(text: string): MailmapEntry[] {
  const entries: MailmapEntry[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, '').trim();
    if (!line) continue;
    const match = line.match(MAILMAP_LINE);
    if (!match) continue;
    const firstName = match[1]?.trim() || null;
    const firstEmail = match[2]?.trim().toLowerCase() || null;
    const secondName = match[3]?.trim() || null;
    const secondEmail = match[4]?.trim().toLowerCase() || null;

    if (firstEmail && secondEmail) {
      entries.push({
        canonicalName: firstName,
        canonicalEmail: firstEmail,
        aliasName: secondName,
        aliasEmail: secondEmail,
      });
      continue;
    }
    if (firstName && firstEmail && !secondEmail) {
      entries.push({
        canonicalName: firstName,
        canonicalEmail: firstEmail,
        aliasName: null,
        aliasEmail: firstEmail,
      });
    }
  }
  return entries;
}

export function canonicalFromMailmap(
  identity: BlameIdentity,
  mailmap: MailmapEntry[],
): BlameIdentity {
  const email = identity.email.trim().toLowerCase();
  const name = identity.name.trim();
  for (const entry of mailmap) {
    const emailMatch =
      Boolean(entry.aliasEmail) && entry.aliasEmail === email;
    const nameMatch =
      Boolean(entry.aliasName) &&
      entry.aliasName!.toLowerCase() === name.toLowerCase();
    if (emailMatch || (nameMatch && !entry.aliasEmail)) {
      return {
        login: identity.login,
        name: entry.canonicalName || identity.name,
        email: entry.canonicalEmail || identity.email,
      };
    }
  }
  return identity;
}

export function resolveIdentity(
  identity: BlameIdentity,
  mailmap: MailmapEntry[] = [],
): ResolvedIdentity {
  const mapped = canonicalFromMailmap(identity, mailmap);
  if (mapped.login && /^[A-Za-z0-9-]+$/.test(mapped.login)) {
    return { key: mapped.login, unresolved: false };
  }
  if (mapped.email) {
    return { key: mapped.email.toLowerCase(), unresolved: true };
  }
  if (mapped.name) {
    return { key: mapped.name, unresolved: true };
  }
  return { key: '', unresolved: true };
}

export function mergeLinesByIdentity(
  files: Array<{ path: string; linesByLogin: Record<string, number> }>,
  identities: Map<string, ResolvedIdentity>,
): Array<{ path: string; linesByLogin: Record<string, number> }> {
  return files.map((file) => {
    const linesByLogin: Record<string, number> = {};
    for (const [raw, lines] of Object.entries(file.linesByLogin)) {
      const resolved = identities.get(raw)?.key || raw;
      if (!resolved) continue;
      linesByLogin[resolved] = (linesByLogin[resolved] ?? 0) + lines;
    }
    return { path: file.path, linesByLogin };
  });
}
