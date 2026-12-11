type CardRow = Record<string, any>;

export function tunnelCardKey(row: CardRow): string {
  return JSON.stringify([row.server_id || 'local', row.id]);
}

export function distinctTunnelCards<T extends CardRow>(rows: readonly T[]): T[] {
  const clean: T[] = [];
  const indices = new Map<string, number>();
  for (const row of rows) {
    if (typeof row.id !== 'string' || row.id.length === 0) { clean.push(row); continue; }
    const key = tunnelCardKey(row);
    const index = indices.get(key);
    if (index === undefined) {
      indices.set(key, clean.length);
      clean.push(row);
      continue;
    }
    const first = clean[index];
    const health = row.health?.state && row.health.state !== 'unknown'
      ? {...first.health, ...row.health} : first.health ?? row.health;
    clean[index] = {...row, ...first, health};
  }
  return clean;
}
