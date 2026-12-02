// ============================================================================
// TokenizAi V2 — Serviço de Importação GitHub
// Integra com a API do GitHub para descobrir e importar repositórios.
// O token do GitHub é fornecido por requisição, nunca armazenado em texto plano.
// ============================================================================

const GITHUB_API_BASE = 'https://api.github.com';

// Diretórios/arquivos sensíveis que nunca devem ser coletados
const BLOCKED_PATHS = [
  '.env',
  '.env.',
  '.git/',
  'node_modules/',
  '.npmrc',
  '.yarnrc',
  '.pnpmfile',
  'id_rsa',
  'id_dsa',
  'id_ecdsa',
  'id_ed25519',
  '*.pem',
  '*.key',
  '*.crt',
  'secrets',
  '.secret',
  'credentials',
];

// Arquivos relevantes para análise de projeto
const RELEVANT_FILES = [
  'package.json',
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'Cargo.toml',
  'Cargo.lock',
  'go.mod',
  'go.sum',
  'pom.xml',
  'build.gradle',
  'settings.gradle',
  'requirements.txt',
  'pyproject.toml',
  'setup.py',
  'setup.cfg',
  'Gemfile',
  'Gemfile.lock',
  'composer.json',
  'composer.lock',
  'mix.exs',
  'mix.lock',
  'CMakeLists.txt',
  'Makefile',
  'docker-compose.yml',
  'Dockerfile',
  '.github/workflows/',
  'README.md',
  'README.rst',
  'README.txt',
  'CONTRIBUTING.md',
  'CHANGELOG.md',
  'LICENSE',
  'LICENSE.txt',
  'tsconfig.json',
  'next.config.js',
  'next.config.mjs',
  'nuxt.config.ts',
  'vite.config.ts',
  'vite.config.js',
  'webpack.config.js',
  'tailwind.config.js',
  'prisma/schema.prisma',
  'supabase/',
];

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: { login: string; type: string };
  html_url: string;
  clone_url: string;
  default_branch: string;
  language?: string | null;
  languages_url: string;
  description?: string | null;
  updated_at: string;
  pushed_at: string;
  size: number;
  private: boolean;
  fork: boolean;
}

export interface GitHubContent {
  name: string;
  path: string;
  type: 'file' | 'dir';
  size: number;
  download_url?: string | null;
}

export interface GitHubLanguage {
  [language: string]: number;
}

export interface GitHubImportResult {
  source: any;
  import: any;
  languages: GitHubLanguage;
  structure: {
    totalFiles: number;
    relevantFiles: string[];
    directories: string[];
  };
  documentation: string[];
  detectedFrameworks: string[];
  commitSha: string;
  commitMessage: string;
  commitAuthoredAt: string;
}

/**
 * Faz uma requisição autenticada à API do GitHub.
 */
async function githubFetch(
  token: string,
  path: string,
  headers: Record<string, string> = {},
): Promise<any> {
  const url = path.startsWith('http') ? path : `${GITHUB_API_BASE}${path}`;
  const requestHeaders: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'TokenizAi-V2-Project-Importer',
    ...headers,
  };
  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, {
    headers: requestHeaders,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`GitHub API ${res.status}: ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

/**
 * Lista repositórios acessíveis pelo token (autenticado).
 */
export async function listGitHubRepositories(
  token: string,
  opts: { perPage?: number; page?: number; sort?: string; direction?: string } = {},
): Promise<GitHubRepo[]> {
  const { perPage = 50, page = 1, sort = 'updated', direction = 'desc' } = opts;
  const data = await githubFetch(
    token,
    `/user/repos?per_page=${perPage}&page=${page}&sort=${sort}&direction=${direction}`,
  );
  return data as GitHubRepo[];
}

/**
 * Busca repositórios por palavra-chave.
 */
export async function searchGitHubRepositories(
  token: string,
  query: string,
  opts: { perPage?: number; page?: number } = {},
): Promise<{ total: number; items: GitHubRepo[] }> {
  const { perPage = 20, page = 1 } = opts;
  const data = await githubFetch(
    token,
    `/search/repositories?q=${encodeURIComponent(query)}&per_page=${perPage}&page=${page}&sort=updated`,
  );
  return {
    total: data.total_count ?? 0,
    items: data.items as GitHubRepo[],
  };
}

/**
 * Obtém metadados de um repositório específico.
 */
export async function getGitHubRepository(
  token: string,
  owner: string,
  repo: string,
): Promise<GitHubRepo> {
  return githubFetch(token, `/repos/${owner}/${repo}`) as Promise<GitHubRepo>;
}

/**
 * Obtém as linguagens detectadas de um repositório.
 */
export async function getGitHubLanguages(
  token: string,
  owner: string,
  repo: string,
): Promise<GitHubLanguage> {
  return githubFetch(token, `/repos/${owner}/${repo}/languages`) as Promise<GitHubLanguage>;
}

/**
 * Obtém o commit mais recente do branch padrão.
 */
export async function getGitHubCommit(
  token: string,
  owner: string,
  repo: string,
  ref: string,
): Promise<{ sha: string; message: string; author_date: string; author_name: string }> {
  const data = await githubFetch(token, `/repos/${owner}/${repo}/commits/${ref}`);
  return {
    sha: data.sha,
    message: data.commit.message,
    author_date: data.commit.author.date,
    author_name: data.commit.author.name,
  };
}

/**
 * Lista o conteúdo de um diretório (raiz ou subcaminho).
 */
export async function getGitHubContents(
  token: string,
  owner: string,
  repo: string,
  path: string = '',
): Promise<GitHubContent[]> {
  return githubFetch(token, `/repos/${owner}/${repo}/contents/${path}`) as Promise<GitHubContent[]>;
}

/**
 * Verifica se um caminho deve ser bloqueado (segredos, dependências, etc.).
 */
function isBlockedPath(path: string): boolean {
  const lower = path.toLowerCase();
  return BLOCKED_PATHS.some((pattern) => {
    if (pattern.startsWith('*.')) {
      const ext = pattern.slice(1);
      return lower.endsWith(ext);
    }
    return lower.includes(pattern.toLowerCase());
  });
}

/**
 * Verifica se um arquivo é relevante para análise de projeto.
 */
function isRelevantFile(path: string): boolean {
  const lower = path.toLowerCase();
  return RELEVANT_FILES.some((pattern) => {
    if (pattern.endsWith('/')) {
      return lower.startsWith(pattern.toLowerCase());
    }
    if (pattern.includes('*')) {
      const glob = pattern.replace(/\*/g, '.*');
      return new RegExp(`^${glob}$`, 'i').test(lower);
    }
    return lower === pattern.toLowerCase() || lower.startsWith(pattern.toLowerCase() + '/');
  });
}

/**
 * Importa um repositório GitHub: coleta metadados, linguagens, estrutura e documentação.
 * Não modifica o código do repositório. Apenas lê.
 */
export async function importGitHubRepository(
  token: string,
  owner: string,
  repo: string,
  branch?: string,
): Promise<GitHubImportResult> {
  // 1. Metadados do repositório
  const metadata = await getGitHubRepository(token, owner, repo);
  const targetBranch = branch || metadata.default_branch;

  // 2. Commit mais recente do branch
  const commit = await getGitHubCommit(token, owner, repo, targetBranch);

  // 3. Linguagens detectadas
  const languages = await getGitHubLanguages(token, owner, repo);

  // 4. Estrutura de arquivos (apenas raiz e primeiros níveis, para não explodir contexto)
  const relevantFiles: string[] = [];
  const directories: string[] = [];
  const documentation: string[] = [];
  const detectedFrameworks: string[] = [];

  async function scanDirectory(currentPath: string, depth: number): Promise<void> {
    if (depth > 3) return; // Limitar profundidade para não exceder contexto
    try {
      const contents = await getGitHubContents(token, owner, repo, currentPath);
      for (const item of contents) {
        if (isBlockedPath(item.path)) continue;
        if (item.type === 'dir') {
          directories.push(item.path);
          await scanDirectory(item.path, depth + 1);
        } else {
          if (isRelevantFile(item.path)) {
            relevantFiles.push(item.path);
            if (
              item.name.toLowerCase().includes('readme') ||
              item.name.toLowerCase().includes('contributing') ||
              item.name.toLowerCase().includes('changelog') ||
              item.name.toLowerCase().includes('license')
            ) {
              documentation.push(item.path);
            }
          }
        }
      }
    } catch {
      // Ignorar diretórios que não podem ser listados
    }
  }

  await scanDirectory('', 0);

  // 5. Detectar frameworks com base em arquivos e linguagens
  const langs = Object.keys(languages).map((l) => l.toLowerCase());
  if (langs.includes('typescript') || langs.includes('javascript')) {
    if (relevantFiles.some((f) => f.includes('package.json'))) {
      detectedFrameworks.push('Node.js');
    }
    if (relevantFiles.some((f) => f.includes('next.config'))) {
      detectedFrameworks.push('Next.js');
    }
    if (relevantFiles.some((f) => f.includes('react')) || relevantFiles.some((f) => f.endsWith('.tsx'))) {
      detectedFrameworks.push('React');
    }
    if (relevantFiles.some((f) => f.includes('vue.config')) || relevantFiles.some((f) => f.endsWith('.vue'))) {
      detectedFrameworks.push('Vue.js');
    }
  }
  if (langs.includes('python')) {
    detectedFrameworks.push('Python');
    if (relevantFiles.some((f) => f.includes('django'))) detectedFrameworks.push('Django');
    if (relevantFiles.some((f) => f.includes('flask'))) detectedFrameworks.push('Flask');
    if (relevantFiles.some((f) => f.includes('fastapi'))) detectedFrameworks.push('FastAPI');
  }
  if (langs.includes('go')) detectedFrameworks.push('Go');
  if (langs.includes('rust')) detectedFrameworks.push('Rust');
  if (langs.includes('php')) detectedFrameworks.push('PHP');
  if (langs.includes('ruby')) detectedFrameworks.push('Ruby');
  if (langs.includes('java')) detectedFrameworks.push('Java');
  if (langs.includes('c#') || langs.includes('csharp')) detectedFrameworks.push('.NET');

  // 6. Estrutura resumida
  const structure = {
    totalFiles: relevantFiles.length + directories.length,
    relevantFiles,
    directories: directories.slice(0, 50), // Limitar para não exceder contexto
  };

  return {
    source: {
      projeto_id: '', // Será preenchido pelo caller
      provider: 'github' as const,
      source_type: 'repository' as const,
      repository_url: metadata.html_url,
      owner: metadata.owner.login,
      organization: metadata.owner.type === 'Organization' ? metadata.owner.login : undefined,
      branch: targetBranch,
      default_branch: metadata.default_branch,
      commit_sha: commit.sha,
      commit_message: commit.message,
      commit_authored_at: commit.author_date,
      detected_languages: Object.keys(languages),
      detected_frameworks: detectedFrameworks,
      detected_technologies: Object.keys(languages),
      structure_summary: { totalFiles: structure.totalFiles, directories: structure.directories.length },
      documentation_files: documentation,
      import_status: 'concluido' as const,
      last_imported_at: new Date().toISOString(),
    },
    import: {
      projeto_id: '', // Será preenchido pelo caller
      import_type: 'github' as const,
      status: 'concluido' as const,
      files_scanned: structure.totalFiles,
      files_relevant: relevantFiles.length,
      secrets_blocked: 0,
      commit_sha: commit.sha,
      branch: targetBranch,
      snapshot_path: null,
      error_message: null,
    },
    languages,
    structure,
    documentation,
    detectedFrameworks,
    commitSha: commit.sha,
    commitMessage: commit.message,
    commitAuthoredAt: commit.author_date,
  };
}
