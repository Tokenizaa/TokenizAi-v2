export function parseProfileList(output: string): Array<{
  id: string;
  name: string;
  title?: string;
  role?: string;
  status: string;
  key?: string;
  slug?: string;
  version?: string;
  folderPath?: string;
  source?: string;
}> {
  const bots: Array<{
    id: string;
    name: string;
    title?: string;
    role?: string;
    status: string;
    key?: string;
    slug?: string;
    version?: string;
    folderPath?: string;
    source?: string;
  }> = [];
  const lines = output.split('\n');
  for (const line of lines) {
    // Parse table format: " ◆default         nvidia/nemotron-3.5-super-   running      —            —"
    // Columns: Profile, Model, Gateway, Alias, Distribution
    const match = line.match(/◆?\s*(\S+)\s+(\S+(?:\s+\S+)*)\s+(\S+)\s+(\S+)\s+(\S+)/);
    if (match && match[1] !== 'Profile' && match[1] !== '───────────────' && !match[1].startsWith('─')) {
      const id = match[1].replace(/^[◆\s]+/, '');
      const model = match[2];
      const gatewayStatus = match[3];
      const alias = match[4] !== '—' ? match[4] : undefined;
      const slug = alias || id;
      bots.push({
        id,
        name: alias || id,
        title: alias || undefined,
        role: model.includes('nemotron') ? 'Nemotron Agent' : 'Agent',
        status: gatewayStatus === 'running' ? 'connected' : 'disconnected',
        key: slug,
        slug,
        version: undefined,
        folderPath: undefined,
        source: 'hermes-cli',
      });
    }
  }
  return bots;
}

export function parseKanbanJson(output: string): Array<{ id: string; title: string; status: string }> {
  try {
    const data = JSON.parse(output);
    return data.map((t: any) => ({
      id: t.id,
      title: t.title,
      status: t.status || 'todo',
    }));
  } catch {
    return [];
  }
}

export function parseCronList(output: string): Array<{ id: string; name: string; schedule: string; enabled: boolean }> {
  const routines: Array<{ id: string; name: string; schedule: string; enabled: boolean }> = [];
  // Tentativa 1: output já é JSON (Hermes pode retornar JSON em versões recentes).
  try {
    const data = JSON.parse(output);
    if (Array.isArray(data)) {
      return data.map((t: any) => ({
        id: String(t.id ?? t.name ?? ''),
        name: String(t.name ?? t.id ?? ''),
        schedule: String(t.schedule ?? t.cron ?? ''),
        enabled: Boolean(t.enabled ?? t.active ?? true),
      }));
    }
  } catch {
    // segue para parse de tabela abaixo
  }
  // Tentativa 2: formato de tabela (linhas com colunas separadas por espacos ou pipes).
  const lines = output.split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('─') || trimmed.startsWith('┌') || trimmed.startsWith('└') || trimmed.includes('Name') || trimmed.includes('Schedule')) continue;
    // Tenta separar por pipe ou por espacos multiples
    const cells = trimmed
      .split(/[│|]/)
      .map((c) => c.trim())
      .filter((c) => c.length > 0);
    if (cells.length >= 3) {
      routines.push({
        id: cells[0],
        name: cells[1],
        schedule: cells[2],
        enabled: (cells[3] ?? 'true').toLowerCase() !== 'false',
      });
    } else {
      const spaced = trimmed.split(/\s{2,}/).map((c) => c.trim()).filter((c) => c.length > 0);
      if (spaced.length >= 3) {
        routines.push({
          id: spaced[0],
          name: spaced[1],
          schedule: spaced[2],
          enabled: (spaced[3] ?? 'true').toLowerCase() !== 'false',
        });
      }
    }
  }
  return routines;
}

export function parseSkillsList(output: string): Array<{ id: string; name: string; description?: string; status: string }> {
  const skills: Array<{ id: string; name: string; description?: string; status: string }> = [];
  const lines = output.split('\n');
  for (const line of lines) {
    // Skip header, borders, and empty lines
    if (!line.includes('│')) continue;
    if (line.includes('┏') || line.includes('┡') || line.includes('┠') || line.includes('┨') || line.includes('┚')) continue;
    
    // Parse data row: │ agency-agents-manager   │                      │ local   │ local   │ enabled │
    const cells = line.split('│').map((c) => c.trim()).filter((c) => c.length > 0);
    if (cells.length >= 5) {
      const name = cells[0];
      const category = cells[1] || undefined;
      const source = cells[2] || undefined;
      const trust = cells[3] || undefined;
      const status = cells[4] || 'unknown';
      
      skills.push({
        id: name,
        name,
        description: category ? `${category} · ${source} · ${trust}` : undefined,
        status,
      });
    }
  }
  return skills;
}
