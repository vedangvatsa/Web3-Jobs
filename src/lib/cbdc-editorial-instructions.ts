/** Reader-facing CBDC copy must not contain writer, cataloguer, or CMS instructions. */
export const CBDC_EDITORIAL_INSTRUCTION_PATTERNS: RegExp[] = [
  /\bwhen writing about\b/i,
  /\bshould not be cited\b/i,
  /\bshould be cited\b/i,
  /\bshould be sourced\b/i,
  /\bshould not be read\b/i,
  /\bshould be read as\b/i,
  /\bpapers should\b/i,
  /\bwatch for a\b/i,
  /\blook for a\b/i,
  /\bbefore treating\b/i,
  /\b(?:^|\. )Treat (?:older|[A-Z])/i,
  /\bTreat e-[A-Z]/i,
  /\bhonest label\b/i,
  /\breader label\b/i,
  /\bright label\b/i,
  /\bthe right label\b/i,
  /\bis often filed next to\b/i,
  /\bnot a procurement timetable\b/i,
  /\binclusion pitch\b/i,
  /\bmust not be conflated\b/i,
  /\btreat regional\b/i,
  /\btreat .+ as background\b/i,
  /\btreat .+ as monitoring\b/i,
  /\btreat .+ as a pilot\b/i,
  /\bto treat as live\b/i,
  /\bif you need ['"]/i,
  /^Compare\b/i,
  /\bCompare it with\b/i,
  /\bCompare with\b/i,
  /\bnot merely exist\b/i,
  /\bhas to beat that\b/i,
  /\bcitable artefact\b/i,
  /\bledger branding is secondary\b/i,
  /\bpublic materials go back to\b/i,
  /\bunless a separate multi-cbdc project is named\b/i,
];

export function findCbdcEditorialInstructions(text: string): string | null {
  for (const re of CBDC_EDITORIAL_INSTRUCTION_PATTERNS) {
    re.lastIndex = 0;
    const hit = re.exec(text);
    if (hit) return hit[0];
  }
  return null;
}