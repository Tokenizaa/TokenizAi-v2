import { createClient, type SupabaseClient } from '@supabase/supabase-js';

type Json = Record<string, unknown>;
type GitHubTreeEntry = { path: string; type: 'blob' | 'tree'; sha: string; size?: number; url: string };
type GitHubRepository = { default_branch: string; full_name: string; html_url: string; private: boolean };

function getAdmin(): SupabaseClient {
  const url = process.env.SUPABASE_URL || '';
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw new Error('Supabase service-role configuration is required for project knowledge ingestion.');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function github<T>(url: string): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(url, { headers });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub API ${response.status} for ${url}: ${body.slice(0, 500)}`);
  }
  return response.json() as Promise<T>;
}

function classifyFile(path: string): { language: string | null; kind: string } {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  const languages: Record<string, string> = {
    ts: 'TypeScript', tsx: 'TypeScript/React', js: 'JavaScript', jsx: 'JavaScript/React',
    py: 'Python', go: 'Go', rs: 'Rust', java: 'Java', kt: 'Kotlin', rb: 'Ruby',
    php: 'PHP', cs: 'C#', sql: 'SQL', prisma: 'Prisma', graphql: 'GraphQL',
    yml: 'YAML', yaml: 'YAML', json: 'JSON', toml: 'TOML', md: 'Markdown',
    mdx: 'MDX', sh: 'Shell', dockerfile: 'Docker',
  };
  const lower = path.toLowerCase();
  if (/^readme(?:\.|$)/.test(lower)) return { language: 'Markdown', kind: 'documentation' };
  if (/(^|\/)(migrations?|supabase\/migrations)(\/|$)/.test(lower) || ext === 'sql') return { language: languages[ext] || 'SQL', kind: 'database' };
  if (/dockerfile|docker-compose|\.ya?ml$|\.toml$/.test(lower) || lower.startsWith('.github/workflows/')) return { language: languages[ext] || 'Configuration', kind: 'infrastructure' };
  if (/package\.json$|pnpm-lock|yarn\.lock|package-lock|requirements\.txt$|pyproject\.toml$|go\.mod$|cargo\.toml$/.test(lower)) return { language: languages[ext] || 'Manifest', kind: 'dependency_manifest' };
  if (/test|spec\./i.test(path)) return { language: languages[ext] || null, kind: 'test' };
  if (['ts','tsx','js','jsx','py','go','rs','java','kt','rb','php','cs'].includes(ext)) return { language: languages[ext], kind: 'source' };
  return { language: languages[ext] || null, kind: 'other' };
}

function decodeBase64(value: string): string {
  const binary = atob(value.replace(/\s/g, ''));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function redactSecrets(value: string): string {
  return value
    .replace(/((?:password|passwd|secret|token|api[_-]?key|private[_-]?key|client[_-]?secret)\\s*[:=]\\s*)(['"]?)[^\\s,'"};]+\\2/gi, '$1[REDACTED]')
    .replace(/(Bearer\\s+)[A-Za-z0-9._~+\\/-]+/gi, '$1[REDACTED]')
    .replace(/(-----BEGIN [A-Z ]*PRIVATE KEY-----)[\\s\\S]*?(-----END [A-Z ]*PRIVATE KEY-----)/g, '$1[REDACTED]$2');
}

function safeExcerpt(value: string, limit: number): string {
  return redactSecrets(value).slice(0, limit);
}

function stableKey(type: string, key: string): string {
  return `${type}:${key.toLowerCase().replace(/[^a-z0-9._/-]+/g, '-').slice(0, 220)}`;
}

export type GitHubKnowledgeImportInput = {
  projectId: string;
  repository: string;
  ref?: string;
};

export async function importGitHubProjectKnowledge(input: GitHubKnowledgeImportInput) {
  const projectId = input.projectId.trim();
  const repository = input.repository.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '');
  if (!projectId || !/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)) {
    throw new Error('Provide a valid projectId and GitHub repository in owner/name format.');
  }

  const db = getAdmin();
  const repo = await github<GitHubRepository>(`https://api.github.com/repos/${repository}`);
  const ref = input.ref?.trim() || repo.default_branch;
  const commit = await github<{ sha: string; commit: { message: string } }>(
    `https://api.github.com/repos/${repository}/commits/${encodeURIComponent(ref)}`,
  );
  const treeResponse = await github<{ tree: GitHubTreeEntry[]; truncated: boolean }>(
    `https://api.github.com/repos/${repository}/git/trees/${commit.sha}?recursive=1`,
  );
  if (treeResponse.truncated) throw new Error('GitHub returned a truncated repository tree; import was stopped to avoid incomplete knowledge.');

  const sourceUri = `https://github.com/${repo.full_name}`;
  const { error: primaryResetError } = await db.from('project_sources').update({ is_primary: false }).eq('project_id', projectId);
  if (primaryResetError) throw primaryResetError;
  const { data: source, error: sourceError } = await db.from('project_sources').upsert({
    project_id: projectId,
    source_type: 'github',
    source_uri: sourceUri,
    repository_full_name: repo.full_name,
    default_branch: repo.default_branch,
    selected_ref: ref,
    last_seen_commit_sha: commit.sha,
    source_metadata: { html_url: repo.html_url, private: repo.private },
    status: 'active',
    is_primary: true,
  }, { onConflict: 'project_id,source_uri' }).select().single();
  if (sourceError) throw sourceError;

  const { data: run, error: runError } = await db.from('project_import_runs').insert({
    project_id: projectId,
    source_id: source.id,
    trigger_type: 'initial_import',
    phase: 'inventory',
    status: 'running',
    source_ref: ref,
    commit_sha: commit.sha,
    started_at: new Date().toISOString(),
  }).select().single();
  if (runError) throw runError;

  try {
    const files = treeResponse.tree.filter((entry) => entry.type === 'blob');
    const inventory = files.map((entry) => {
      const classification = classifyFile(entry.path);
      return {
        project_id: projectId,
        source_id: source.id,
        import_run_id: run.id,
        file_path: entry.path,
        blob_sha: entry.sha,
        language: classification.language,
        file_kind: classification.kind,
        size_bytes: entry.size || null,
        parse_status: 'pending',
      };
    });

    for (let offset = 0; offset < inventory.length; offset += 100) {
      const { error } = await db.from('project_source_files').upsert(inventory.slice(offset, offset + 100), {
        onConflict: 'source_id,file_path',
      });
      if (error) throw error;
    }

    const selected = files.filter((entry) => {
      const p = entry.path.toLowerCase();
      const base = p.split('/').pop() || '';
      return /(^|\/)(readme|package\.json|pyproject\.toml|requirements\.txt|go\.mod|cargo\.toml|dockerfile|docker-compose\.ya?ml|schema\.prisma|\.env\.example)$/.test(p)
        || /(^|\/)(migrations?|supabase\/migrations)\//.test(p)
        || /(^|\/)(\.github\/workflows|\.github\/actions)\//.test(p)
        || /(^|\/)(src|app|server|api|backend|frontend|packages)\//.test(p) && /\.(ts|tsx|js|jsx|py|go|rs|java|sql|prisma|graphql)$/.test(p)
        || /^(vite|next|nuxt|angular|tsconfig|wrangler|render)\./.test(base);
    }).filter((entry) => (entry.size || 0) <= 180_000).slice(0, 350);

    const parsed: Array<{ path: string; content: string; kind: string; language: string | null }> = [];
    for (let offset = 0; offset < selected.length; offset += 5) {
      const batch = await Promise.all(selected.slice(offset, offset + 5).map(async (entry) => {
        try {
          const file = await github<{ content?: string; encoding?: string }>(
            `https://api.github.com/repos/${repo.full_name}/contents/${encodeURIComponent(entry.path).replace(/%2F/g, '/') }?ref=${encodeURIComponent(commit.sha)}`,
          );
          if (!file.content || file.encoding !== 'base64') return null;
          const classification = classifyFile(entry.path);
          return { path: entry.path, content: decodeBase64(file.content), kind: classification.kind, language: classification.language };
        } catch {
          return null;
        }
      }));
      parsed.push(...batch.filter((item): item is NonNullable<typeof item> => item !== null));
    }

    const items: Array<Record<string, unknown>> = [];
    const edges: Array<Record<string, unknown>> = [];
    const add = (type: string, key: string, name: string, description: string, facts: Json, evidence: Json[]) => {
      items.push({
        project_id: projectId, source_id: source.id, import_run_id: run.id,
        item_type: type, stable_key: stableKey(type, key), name, description,
        confidence: 0.9, facts, evidence, last_verified_at: new Date().toISOString(),
      });
    };

    add('repository', repo.full_name, repo.full_name, `GitHub repository at ${repo.html_url}`, {
      defaultBranch: repo.default_branch, analyzedRef: ref, commitSha: commit.sha, private: repo.private,
    }, [{ type: 'github_api', url: repo.html_url, commit: commit.sha }]);

    const languages = new Map<string, number>();
    const directories = new Set<string>();
    for (const file of files) {
      const c = classifyFile(file.path);
      if (c.language) languages.set(c.language, (languages.get(c.language) || 0) + 1);
      const parts = file.path.split('/');
      if (parts.length > 1) directories.add(parts[0]);
    }
    add('module', 'repository-root', 'Estrutura do repositório', 'Diretórios de primeiro nível identificados no commit analisado.', {
      topLevelDirectories: [...directories].sort(), fileCount: files.length, treeTruncated: false,
    }, [{ type: 'git_tree', commit: commit.sha, paths: [...directories].sort() }]);
    for (const [language, count] of languages) add('dependency', `language-${language}`, language, `${count} arquivos identificados pela extensão.`, {
      category: 'language', fileCount: count,
    }, [{ type: 'git_tree', commit: commit.sha, fileExtensions: files.filter((f) => classifyFile(f.path).language === language).slice(0, 30).map((f) => f.path) }]);

    for (const file of parsed) {
      const evidence = [{ type: 'source_file', path: file.path, commit: commit.sha }];
      if (/^readme(?:\.|$)/i.test(file.path.split('/').pop() || '')) {
        const heading = file.content.match(/^#\s+(.+)$/m)?.[1] || repo.full_name;
        const summary = file.content.split(/\n\s*\n/).find((part) => part.trim() && !part.trim().startsWith('#'))?.slice(0, 1200) || '';
        add('purpose', 'project-purpose', heading, summary, { readmePath: file.path }, evidence);
      }
      if (file.kind === 'dependency_manifest') {
        add('dependency', file.path, file.path, 'Manifesto de dependências/configuração detectado.', {
          path: file.path, excerpt: safeExcerpt(file.content, 12000),
        }, evidence);
      }
      if (file.kind === 'database') {
        add('database', file.path, file.path, 'Arquivo de banco, schema ou migration identificado.', {
          path: file.path, migration: /migration/i.test(file.path), excerpt: safeExcerpt(file.content, 16000),
        }, evidence);
      }
      if (file.kind === 'infrastructure') {
        add('infrastructure', file.path, file.path, 'Configuração de infraestrutura/deploy identificada.', {
          path: file.path, excerpt: file.content.slice(0, 12000),
        }, evidence);
      }
      const endpoints = [...file.content.matchAll(/(?:app|router|server)\.(get|post|put|patch|delete)\(\s*['"`]([^'"`]+)['"`]/g)]
        .slice(0, 80).map((match) => ({ method: match[1].toUpperCase(), path: match[2] }));
      for (const endpoint of endpoints) add('endpoint', `${file.path}:${endpoint.method}:${endpoint.path}`,
        `${endpoint.method} ${endpoint.path}`, `Endpoint declarado em ${file.path}.`, endpoint, evidence);
      const imports = [...file.content.matchAll(/(?:from\s+|require\()\s*['"]([^'"]+)['"]/g)]
        .slice(0, 120).map((match) => match[1]);
      if (imports.length) add('module', file.path, file.path, 'Arquivo de código com dependências/imports detectados.', {
        path: file.path, imports: [...new Set(imports)],
      }, evidence);
    }

    const { data: savedItems, error: itemError } = await db.from('project_knowledge_items')
      .upsert(items, { onConflict: 'project_id,item_type,stable_key' }).select('id,item_type,stable_key');
    if (itemError) throw itemError;

    const itemByKey = new Map((savedItems || []).map((item: any) => [`${item.item_type}:${item.stable_key}`, item.id]));
    const repoItem = itemByKey.get(`repository:${stableKey('repository', repo.full_name)}`);
    for (const item of savedItems || []) {
      if (item.id !== repoItem) edges.push({
        project_id: projectId, from_item_id: repoItem, to_item_id: item.id,
        relation_type: 'contains', confidence: 0.85,
        evidence: [{ type: 'repository_tree', commit: commit.sha }],
      });
    }
    for (let offset = 0; offset < edges.length; offset += 100) {
      const { error } = await db.from('project_knowledge_edges').upsert(edges.slice(offset, offset + 100), {
        onConflict: 'from_item_id,to_item_id,relation_type',
      });
      if (error) throw error;
    }

    const { data: previous } = await db.from('project_knowledge_snapshots')
      .select('version').eq('project_id', projectId).eq('source_id', source.id).order('version', { ascending: false }).limit(1);
    const version = (previous?.[0]?.version || 0) + 1;
    const { error: snapshotError } = await db.from('project_knowledge_snapshots').insert({
      project_id: projectId, source_id: source.id, import_run_id: run.id,
      source_ref: ref, commit_sha: commit.sha, version,
      executive_summary: `Inventário de ${files.length} arquivos em ${repo.full_name}; ${parsed.length} arquivos-chave processados.`,
      architecture_summary: 'Mapa inicial extraído de estrutura, manifests, código, migrations e configurações. Relações e interpretações ainda exigem validação semântica.',
      coverage: {
        inventoryFiles: files.length, parsedKeyFiles: parsed.length,
        languages: Object.fromEntries(languages), topLevelDirectories: [...directories].sort(),
        categories: { source: parsed.filter((f) => f.kind === 'source').length, database: parsed.filter((f) => f.kind === 'database').length, infrastructure: parsed.filter((f) => f.kind === 'infrastructure').length },
        limitations: ['A extração inicial é heurística; não equivale a compreensão semântica completa.', 'Arquivos binários e arquivos acima do limite não são processados.', 'Repositórios adicionais precisam ser vinculados como fontes próprias.'],
      },
      knowledge_item_count: savedItems?.length || 0, relationship_count: edges.length,
    });
    if (snapshotError) throw snapshotError;

    const { error: sourceUpdateError } = await db.from('project_sources').update({
      last_seen_commit_sha: commit.sha, selected_ref: ref, updated_at: new Date().toISOString(),
    }).eq('id', source.id);
    if (sourceUpdateError) throw sourceUpdateError;

    const { error: finishError } = await db.from('project_import_runs').update({
      phase: 'completed', status: 'completed', finished_at: new Date().toISOString(),
      summary: `Inventariados ${files.length} arquivos; processados ${parsed.length}; persistidos ${savedItems?.length || 0} itens e ${edges.length} relações.`,
      metrics: { files: files.length, parsed: parsed.length, knowledgeItems: savedItems?.length || 0, relationships: edges.length, commitSha: commit.sha },
    }).eq('id', run.id);
    if (finishError) throw finishError;

    return {
      projectId, sourceId: source.id, importRunId: run.id, repository: repo.full_name,
      ref, commitSha: commit.sha, fileCount: files.length, parsedFileCount: parsed.length,
      knowledgeItemCount: savedItems?.length || 0, relationshipCount: edges.length, snapshotVersion: version,
      warning: 'A primeira extração constrói inventário e conhecimento estrutural heurístico. Validação semântica e atualização incremental são etapas adicionais.',
    };
  } catch (error) {
    await db.from('project_import_runs').update({
      status: 'failed', phase: 'discovery', finished_at: new Date().toISOString(),
      error_details: { message: error instanceof Error ? error.message : String(error) },
    }).eq('id', run.id);
    throw error;
  }
}

export async function getProjectKnowledge(projectId: string) {
  const db = getAdmin();
  const [sources, runs, items, edges, snapshots] = await Promise.all([
    db.from('project_sources').select('*').eq('project_id', projectId).order('created_at', { ascending: false }),
    db.from('project_import_runs').select('*').eq('project_id', projectId).order('created_at', { ascending: false }).limit(20),
    db.from('project_knowledge_items').select('*').eq('project_id', projectId).eq('lifecycle_status', 'current').order('item_type'),
    db.from('project_knowledge_edges').select('*').eq('project_id', projectId),
    db.from('project_knowledge_snapshots').select('*').eq('project_id', projectId).order('generated_at', { ascending: false }).limit(20),
  ]);
  for (const result of [sources, runs, items, edges, snapshots]) if (result.error) throw result.error;
  return {
    sources: sources.data || [], importRuns: runs.data || [], items: items.data || [],
    relationships: edges.data || [], snapshots: snapshots.data || [],
  };
}
