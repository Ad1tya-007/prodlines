export interface CodeownersRule {
  pattern: string;
  owners: string[];
  line: number;
}

export interface CodeownersDriftItem {
  path: string;
  declared: string[];
  actual: string[];
  topOwner: string | null;
  unmatched: boolean;
}

export interface CodeownersDrift {
  present: boolean;
  rules: number;
  filesChecked: number;
  mismatches: CodeownersDriftItem[];
  unowned: string[];
}

function stripComment(line: string): string {
  const hash = line.indexOf('#');
  return (hash >= 0 ? line.slice(0, hash) : line).trim();
}

export function parseCodeowners(text: string): CodeownersRule[] {
  const rules: CodeownersRule[] = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, index) => {
    const line = stripComment(raw);
    if (!line) return;
    const parts = line.split(/\s+/);
    const pattern = parts[0];
    if (!pattern) return;
    const owners = parts
      .slice(1)
      .map((owner) => owner.replace(/^@/, '').toLowerCase())
      .filter(Boolean);
    rules.push({ pattern, owners, line: index + 1 });
  });
  return rules;
}

function globToRegExp(pattern: string): RegExp {
  let source = pattern.replace(/^\//, '');
  const directoryOnly = source.endsWith('/');
  if (directoryOnly) source = source.slice(0, -1);
  source = source
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*/g, '::DOUBLESTAR::')
    .replace(/\*/g, '[^/]*')
    .replace(/::DOUBLESTAR::/g, '.*');
  if (!pattern.includes('/')) {
    return new RegExp(`(?:^|/)${source}${directoryOnly ? '(?:/.*)?$' : '$'}`);
  }
  return new RegExp(`^${source}${directoryOnly ? '(?:/.*)?$' : '(?:/.*)?$'}`);
}

export function matchCodeowners(
  path: string,
  rules: CodeownersRule[],
): CodeownersRule | null {
  let matched: CodeownersRule | null = null;
  for (const rule of rules) {
    if (globToRegExp(rule.pattern).test(path)) {
      matched = rule;
    }
  }
  return matched;
}

export function codeownersDrift(
  files: Array<{ path: string; linesByLogin: Record<string, number> }>,
  rules: CodeownersRule[] | null,
): CodeownersDrift {
  if (!rules) {
    return {
      present: false,
      rules: 0,
      filesChecked: files.length,
      mismatches: [],
      unowned: [],
    };
  }

  const mismatches: CodeownersDriftItem[] = [];
  const unowned: string[] = [];

  for (const file of files) {
    const ranked = Object.entries(file.linesByLogin)
      .filter(([, lines]) => lines > 0)
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const actual = ranked.map(([login]) => login.toLowerCase());
    const topOwner = actual[0] ?? null;
    const rule = matchCodeowners(file.path, rules);
    if (!rule || rule.owners.length === 0) {
      unowned.push(file.path);
      continue;
    }
    const declared = rule.owners.filter((owner) => !owner.includes('/'));
    if (declared.length === 0) continue;
    if (topOwner && !declared.includes(topOwner)) {
      mismatches.push({
        path: file.path,
        declared,
        actual,
        topOwner,
        unmatched: true,
      });
    }
  }

  return {
    present: true,
    rules: rules.length,
    filesChecked: files.length,
    mismatches: mismatches.slice(0, 40),
    unowned: unowned.slice(0, 40),
  };
}
