import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'docs');

const REPO = 'kubernetes/website';
const RAW_BASE = `https://raw.githubusercontent.com/${REPO}`;

/** Extract node metadata directly from TypeScript data files */
async function loadNodeEntries() {
  const files = [
    path.join(ROOT, 'src', 'data', 'nodes-core.ts'),
    path.join(ROOT, 'src', 'data', 'nodes-infra.ts'),
    path.join(ROOT, 'src', 'data', 'nodes-ecosystem.ts'),
  ];
  const entries = [];
  for (const file of files) {
    const content = await fs.readFile(file, 'utf8');
    // Match each top-level node object
    const blocks = content.split(/\n  \{\n    id: '/).slice(1);
    for (const block of blocks) {
      const id = block.match(/^([^']+)'/)?.[1];
      const name = block.match(/name:\s*'([^']+)'/)?.[1];
      const category = block.match(/category:\s*'([^']+)'/)?.[1];
      const docSlug = block.match(/docSlug:\s*'([^']*)'/)?.[1] ?? '';
      const enUrl = block.match(/enUrl:\s*'([^']+)'/)?.[1];
      const jaUrl = block.match(/jaUrl:\s*'([^']+)'/)?.[1];
      const externalSource = block.match(/externalSource:\s*'([^']+)'/)?.[1];
      if (id && name && enUrl) {
        entries.push({ id, name, category, docSlug, enUrl, jaUrl, externalSource });
      }
    }
  }
  return entries;
}

async function getLatestCommitSha() {
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/commits/main`, {
      headers: { 'User-Agent': 'kubernetes-knowledge-explorer' },
    });
    if (res.ok) {
      const data = await res.json();
      return data.sha;
    }
  } catch {
    // fallback to main branch ref
  }
  return 'main';
}

async function fetchMarkdown(ref, lang, slug) {
  const candidates = [
    `content/${lang}/docs/${slug}.md`,
    `content/${lang}/docs/${slug}/_index.md`,
    `content/${lang}/docs/${slug}/index.md`,
  ];
  for (const relPath of candidates) {
    const url = `${RAW_BASE}/${ref}/${relPath}`;
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'kubernetes-knowledge-explorer' },
      });
      if (res.ok) {
        const text = await res.text();
        if (text && text.trim().length > 40) {
          return { relPath, text };
        }
      }
    } catch {
      // try next candidate
    }
  }
  return null;
}

function parseFrontmatter(md) {
  const match = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    return { title: '', body: md };
  }
  const fm = match[1];
  const body = match[2];
  const titleMatch = fm.match(/^title:\s*(?:"([^"]+)"|'([^']+)'|(.+))$/m);
  const title = (titleMatch?.[1] || titleMatch?.[2] || titleMatch?.[3] || '').trim();
  return { title, body };
}

function cleanHugoShortcodes(text) {
  let out = text;

  // Replace glossary_tooltip with its visible text or term_id
  out = out.replace(
    /\{\{<\s*glossary_tooltip\s+([^>]*?)\s*>\}\}/g,
    (_, attrs) => {
      const t = attrs.match(/text="([^"]+)"/)?.[1] || attrs.match(/term_id="([^"]+)"/)?.[1] || '';
      return t;
    }
  );

  // Replace {{% heading "whatsnext" %}} etc.
  out = out.replace(/\{\{[<%]\s*heading\s+"whatsnext"\s*[>%]\}\}/g, '## What\'s next');
  out = out.replace(/\{\{[<%]\s*heading\s+"prerequisites"\s*[>%]\}\}/g, '## Prerequisites');
  out = out.replace(/\{\{[<%]\s*heading\s+"objectives"\s*[>%]\}\}/g, '## Objectives');
  out = out.replace(/\{\{[<%]\s*heading\s+"([^"]+)"\s*[>%]\}\}/g, '## $1');

  // Replace glossary_definition body
  out = out.replace(/\{\{<\s*glossary_definition[^>]*>\}\}/g, '');

  // Strip comments and feature-state / overview / body wrapper tags
  out = out.replace(/<!--[\s\S]*?-->/g, '');
  out = out.replace(/\{\{[<%]\s*\/?(overview|body|capture|tabs|tab|codenew|code_sample|feature-state|api-reference|thirdparty-content|mermaid|figure|table|version-check)[^>%]*[>%]\}\}/g, '');

  // Convert note/caution/warning shortcodes to readable markers
  out = out.replace(/\{\{[<%]\s*(note|caution|warning)\s*[>%]\}\}/gi, (_, kind) => `\n[${kind.toUpperCase()}] `);
  out = out.replace(/\{\{[<%]\s*\/(note|caution|warning)\s*[>%]\}\}/gi, '\n');

  // Strip any remaining unknown shortcodes safely
  out = out.replace(/\{\{[<%][^>%]*[>%]\}\}/g, '');

  // Convert relative markdown links [label](/docs/...) to plain text label
  out = out.replace(/\[([^\]]+)\]\((?:\/docs\/|\/ja\/docs\/|#)[^)]+\)/g, '$1');
  // Keep external link label cleanly
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1 ($2)');

  // Strip inline HTML anchors / span tags while keeping text
  out = out.replace(/<a\b[^>]*>(.*?)<\/a>/gi, '$1');
  out = out.replace(/<br\s*\/?>/gi, '\n');

  return out;
}

function parseMarkdownToBlocks(rawBody) {
  const cleaned = cleanHugoShortcodes(rawBody);
  const lines = cleaned.split(/\r?\n/);
  const blocks = [];

  let inCode = false;
  let codeLines = [];
  let paraLines = [];
  let listLines = [];

  const flushPara = () => {
    if (paraLines.length > 0) {
      const text = paraLines.join(' ').replace(/\s+/g, ' ').trim();
      if (text && text !== '---') {
        blocks.push({ type: 'paragraph', text });
      }
      paraLines = [];
    }
  };

  const flushList = () => {
    if (listLines.length > 0) {
      const text = listLines.join('\n').trim();
      if (text) {
        blocks.push({ type: 'list', text });
      }
      listLines = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();

    if (line.trim().startsWith('```')) {
      flushPara();
      flushList();
      if (!inCode) {
        inCode = true;
        codeLines = [];
      } else {
        inCode = false;
        const text = codeLines.join('\n').trim();
        if (text) {
          blocks.push({ type: 'code', text });
        }
        codeLines = [];
      }
      continue;
    }

    if (inCode) {
      codeLines.push(rawLine);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed) {
      flushPara();
      flushList();
      continue;
    }

    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      flushPara();
      flushList();
      const level = headingMatch[1].length;
      const anchorMatch = headingMatch[2].match(/\{#([^}]+)\}/);
      const anchor = anchorMatch ? anchorMatch[1].trim().toLowerCase() : undefined;
      const text = headingMatch[2].replace(/\s*\{#[^}]+\}\s*$/, '').trim();
      if (text) {
        blocks.push({ type: 'heading', level, text, anchor });
      }
      continue;
    }

    if (/^([-*+]|\d+\.)\s+/.test(trimmed)) {
      flushPara();
      listLines.push(trimmed);
      continue;
    }

    // Continuation of list or paragraph
    if (listLines.length > 0 && /^\s{2,}/.test(rawLine)) {
      listLines[listLines.length - 1] += ' ' + trimmed;
      continue;
    }

    flushList();
    paraLines.push(trimmed);
  }

  flushPara();
  flushList();

  // Keep a manageable cap so very long reference pages stay crisp (up to 90 blocks)
  return blocks.slice(0, 90);
}

/** Split blocks into heading-anchored sections so EN and JA stay aligned across sections */
function splitBySections(blocks) {
  const sections = [];
  let current = { heading: null, items: [] };
  for (const b of blocks) {
    if (b.type === 'heading' && (b.level ?? 2) <= 3) {
      if (current.heading || current.items.length > 0) {
        sections.push(current);
      }
      current = { heading: b, items: [] };
    } else {
      current.items.push(b);
    }
  }
  if (current.heading || current.items.length > 0) {
    sections.push(current);
  }
  return sections;
}

function alignBilingualBlocks(enBlocks, jaBlocks) {
  if (!jaBlocks || jaBlocks.length === 0) {
    return enBlocks.map((b, i) => ({
      id: `b-${i + 1}`,
      type: b.type,
      level: b.level,
      en: b.text,
    }));
  }

  const enSections = splitBySections(enBlocks);
  const jaSections = splitBySections(jaBlocks);
  const aligned = [];
  let counter = 1;

  // Map JA sections by explicit heading anchor when present
  const usedJa = new Set();
  const jaByAnchor = new Map();
  jaSections.forEach((sec, idx) => {
    const anchor = sec.heading?.anchor;
    if (anchor && !jaByAnchor.has(anchor)) {
      jaByAnchor.set(anchor, idx);
    }
  });

  let jaCursor = 0;

  for (let s = 0; s < enSections.length; s++) {
    const es = enSections[s];
    let js = undefined;

    const anchor = es.heading?.anchor;
    if (anchor && jaByAnchor.has(anchor)) {
      const idx = jaByAnchor.get(anchor);
      if (!usedJa.has(idx)) {
        js = jaSections[idx];
        usedJa.add(idx);
        jaCursor = Math.max(jaCursor, idx + 1);
      }
    } else {
      while (jaCursor < jaSections.length && usedJa.has(jaCursor)) {
        jaCursor++;
      }
      if (jaCursor < jaSections.length) {
        // Avoid consuming a JA section that explicitly belongs to a later EN anchor
        const nextJaAnchor = jaSections[jaCursor].heading?.anchor;
        const claimedLater =
          nextJaAnchor &&
          enSections.slice(s + 1).some((later) => later.heading?.anchor === nextJaAnchor);
        if (!claimedLater) {
          js = jaSections[jaCursor];
          usedJa.add(jaCursor);
          jaCursor++;
        }
      }
    }

    if (es?.heading || js?.heading) {
      aligned.push({
        id: `b-${counter++}`,
        type: 'heading',
        level: es?.heading?.level ?? js?.heading?.level ?? 2,
        en: es?.heading?.text ?? '',
        ja: js?.heading?.text ?? undefined,
      });
    }

    const eItems = es?.items ?? [];
    const jItems = js?.items ?? [];
    const maxItems = Math.max(eItems.length, jItems.length);
    for (let i = 0; i < maxItems; i++) {
      const eb = eItems[i];
      const jb = jItems[i];
      aligned.push({
        id: `b-${counter++}`,
        type: eb?.type ?? jb?.type ?? 'paragraph',
        level: eb?.level ?? jb?.level,
        en: eb?.text ?? '',
        ja: jb?.text ?? undefined,
      });
    }
  }

  return aligned;
}

async function runWithConcurrency(items, limit, worker) {
  const results = new Array(items.length);
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const current = idx++;
      results[current] = await worker(items[current], current);
    }
  });
  await Promise.all(runners);
  return results;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const entries = await loadNodeEntries();
  console.log(`Found ${entries.length} nodes in data files.`);

  const commitSha = await getLatestCommitSha();
  console.log(`Using kubernetes/website commit: ${commitSha}`);

  // Cache by docSlug so nodes sharing a doc page don't refetch
  const slugCache = new Map();
  const uniqueSlugs = [...new Set(entries.map((e) => e.docSlug).filter(Boolean))];

  await runWithConcurrency(uniqueSlugs, 6, async (slug) => {
    const [enRes, jaRes] = await Promise.all([
      fetchMarkdown(commitSha, 'en', slug),
      fetchMarkdown(commitSha, 'ja', slug),
    ]);
    slugCache.set(slug, { enRes, jaRes });
    const markEn = enRes ? 'EN:ok' : 'EN:--';
    const markJa = jaRes ? 'JA:ok' : 'JA:--';
    console.log(`  [${markEn} ${markJa}] ${slug}`);
  });

  const fetchedAt = new Date().toISOString();
  const coverageEntries = [];
  let enCount = 0;
  let jaCount = 0;

  for (const entry of entries) {
    const cached = slugCache.get(entry.docSlug) || { enRes: null, jaRes: null };
    const enParsed = cached.enRes ? parseFrontmatter(cached.enRes.text) : null;
    const jaParsed = cached.jaRes ? parseFrontmatter(cached.jaRes.text) : null;

    const enBlocks = enParsed ? parseMarkdownToBlocks(enParsed.body) : [];
    const jaBlocks = jaParsed ? parseMarkdownToBlocks(jaParsed.body) : [];
    const blocks = alignBilingualBlocks(enBlocks, jaBlocks);

    const hasEn = enBlocks.length > 0;
    const hasJa = jaBlocks.length > 0;
    if (hasEn) enCount++;
    if (hasJa) jaCount++;

    const notes = hasEn && hasJa
      ? `kubernetes/website 公式英語原文・公式日本語訳からブロック抽出（${blocks.length}ブロック）。表示用にHugoショートコードの簡略化・セクション単位アラインメントを実施。`
      : hasEn
      ? `kubernetes/website 公式英語原文のみ収録（${blocks.length}ブロック）。日本語公式ページは未翻訳または別構成のため英語原文と独自日本語解説を表示。`
      : entry.externalSource
      ? `外部公式ドキュメント（${entry.externalSource}）。本文転載は行わず、独自解説・図解・YAMLと公式リンクを提供。`
      : '本文未収録。公式ドキュメントリンクを参照してください。';

    const docData = {
      id: entry.id,
      titleEn: enParsed?.title || entry.name,
      titleJa: jaParsed?.title || undefined,
      enUrl: entry.enUrl,
      jaUrl: hasJa ? entry.jaUrl : undefined,
      sourceRepo: `https://github.com/${REPO}`,
      sourceCommit: commitSha,
      enPath: cached.enRes?.relPath,
      jaPath: cached.jaRes?.relPath,
      hasEn,
      hasJa,
      license: 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)',
      attribution: 'Documentation derived from Kubernetes Documentation (https://kubernetes.io/docs/), Copyright © The Kubernetes Authors, licensed under CC BY 4.0.',
      notes,
      fetchedAt,
      blocks,
    };

    await fs.writeFile(
      path.join(OUT_DIR, `${entry.id}.json`),
      JSON.stringify(docData),
      'utf8'
    );

    coverageEntries.push({
      id: entry.id,
      name: entry.name,
      category: entry.category,
      hasEn,
      hasJa,
      blockCount: blocks.length,
      enUrl: entry.enUrl,
      jaUrl: hasJa ? entry.jaUrl : undefined,
      notes,
    });
  }

  const summary = {
    generatedAt: fetchedAt,
    sourceCommit: commitSha,
    totalNodes: entries.length,
    enCount,
    jaCount,
    entries: coverageEntries,
  };

  await fs.writeFile(
    path.join(OUT_DIR, 'coverage.json'),
    JSON.stringify(summary, null, 2),
    'utf8'
  );

  console.log(`\nDone! Total: ${entries.length} | EN: ${enCount} | JA: ${jaCount}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
