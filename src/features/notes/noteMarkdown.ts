import type { Note } from '@/db/noteRepository';

/** Escapes a value for a YAML double-quoted string. */
function yamlString(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, ' ')}"`;
}

/**
 * The note as Markdown with a small front-matter block (the format Obsidian reads).
 * Multi-page notes get a "Page n" heading per page; single-page notes are just the text.
 */
export function noteToMarkdown(note: Note): string {
  const lines = [
    '---',
    `title: ${yamlString(note.title)}`,
    `collection: ${yamlString(note.categoryName)}`,
    `created: ${note.createdAt}`,
    `tags: [${note.tags.map(yamlString).join(', ')}]`,
    `source: Inked`,
    '---',
    '',
    `# ${note.title}`,
    '',
  ];
  const pages = note.pages.filter((page) => page.text.trim() !== '');
  if (pages.length > 1) {
    pages.forEach((page, index) => {
      lines.push(`## Page ${index + 1}`, '', page.text.trim(), '');
    });
  } else {
    lines.push(note.body.trim(), '');
  }
  if (note.memo) lines.push('---', '', `Memo: ${note.memo}`, '');
  return lines.join('\n');
}
