// Seeded PRNG (mulberry32) — deterministic per email_queue.id
function seedFromId(id: string): number {
  let hash = 0
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash + id.charCodeAt(i)) | 0
  }
  return Math.abs(hash)
}

function mulberry32(seed: number) {
  let s = seed
  return function () {
    s += 0x6d2b79f5
    let z = s
    z = Math.imul(z ^ (z >>> 15), z | 1)
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(arr: T[], rand: () => number): T {
  return arr[Math.floor(rand() * arr.length)]
}

const SYNONYMS: Record<string, string[]> = {
  get: ['receive', 'obtain', 'grab', 'access', 'get'],
  help: ['assist', 'support', 'help', 'aid'],
  need: ['require', 'need', 'want'],
  use: ['utilize', 'use', 'leverage', 'apply'],
  see: ['view', 'check', 'see', 'look at'],
  want: ['would like', 'want', 'hope', 'aim'],
  show: ['display', 'present', 'show', 'reveal'],
  offer: ['provide', 'offer', 'deliver', 'share'],
  improve: ['enhance', 'improve', 'optimize', 'boost'],
  great: ['excellent', 'great', 'outstanding', 'fantastic'],
  quick: ['fast', 'quick', 'rapid', 'swift'],
  free: ['complimentary', 'free', 'no-cost'],
  start: ['begin', 'start', 'kick off', 'launch'],
  learn: ['discover', 'learn', 'explore', 'find out about'],
  new: ['latest', 'new', 'fresh', 'recent'],
}

const GREETINGS = ['Hi', 'Hey', 'Hello', 'Dear', 'Greetings']

const FILLERS: Record<string, string[]> = {
  'just wanted to': ['wanted to', 'reaching out to', 'writing to', 'wanted to take a moment to'],
  'I wanted to': ['I am reaching out to', 'I wanted to', 'I am writing to'],
  'hope you are': ['hope you\'re', 'hope you are', 'trust you are', 'hope all is well and you are'],
  'please feel free': ['feel free', 'please feel free', 'don\'t hesitate', 'please go ahead'],
  'let me know': ['let me know', 'feel free to let me know', 'please let me know', 'do let me know'],
}

const SIGNATURES = [
  'Best regards',
  'Kind regards',
  'Warm regards',
  'Best',
  'Thanks',
  'Thank you',
  'Cheers',
  'With appreciation',
]

const NUMBERS: Record<string, string[]> = {
  '1': ['one', '1'],
  '2': ['two', '2'],
  '3': ['three', '3'],
  '5': ['five', '5'],
  '7': ['seven', '7'],
  '10': ['ten', '10'],
  '100': ['a hundred', '100'],
}

const EMOJIS = ['✨', '🚀', '💡', '🎯', '👋', '📌', '🔥', '💼', '🌟', '✅']

// Zero-width non-joiner — invisible to spam filters scanning raw strings
const ZWSP = '​'

export interface MutationOptions {
  emojiEnabled?: boolean
  recipientName?: string
}

export function mutateText(
  text: string,
  queueId: string,
  opts: MutationOptions = {}
): string {
  const rand = mulberry32(seedFromId(queueId))
  let result = text

  // Greeting rotation: replace {name} placeholder
  if (opts.recipientName) {
    result = result.replace(/\{name\}/g, opts.recipientName)
    result = result.replace(/\{Name\}/g, opts.recipientName)
  }

  // Greeting rotation
  result = result.replace(
    /\b(Hi|Hey|Hello|Dear)\b(\s+\{name\}|\s+[A-Z][a-z]+)?/,
    (match) => {
      const greeting = pick(GREETINGS, rand)
      const rest = match.replace(/^(Hi|Hey|Hello|Dear)/, '')
      return greeting + rest
    }
  )

  // Filler word rotation
  for (const [pattern, replacements] of Object.entries(FILLERS)) {
    const regex = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')
    result = result.replace(regex, () => pick(replacements, rand))
  }

  // Synonym swap
  for (const [word, synonyms] of Object.entries(SYNONYMS)) {
    if (rand() > 0.5) continue // only swap ~50% of occurrences
    const regex = new RegExp(`\\b${word}\\b`, 'gi')
    result = result.replace(regex, () => pick(synonyms, rand))
  }

  // Number formatting
  for (const [num, variants] of Object.entries(NUMBERS)) {
    const regex = new RegExp(`\\b${num}\\b`, 'g')
    result = result.replace(regex, () => pick(variants, rand))
  }

  // Signature variation
  result = result.replace(
    /\b(Best regards|Kind regards|Warm regards|Best|Thanks|Thank you|Cheers)\b/gi,
    () => pick(SIGNATURES, rand)
  )

  // Punctuation variation on greeting line
  result = result.replace(/Hello,/, rand() > 0.5 ? 'Hello!' : 'Hello,')
  result = result.replace(/Hi,/, rand() > 0.5 ? 'Hi!' : 'Hi,')

  // Whitespace injection: insert ZWSP between some words (every ~8th space)
  let spaceCount = 0
  result = result.replace(/ /g, (match) => {
    spaceCount++
    if (spaceCount % 8 === 0 && rand() > 0.3) return ZWSP + match
    return match
  })

  // Optional emoji insertion in subject (single emoji at end)
  if (opts.emojiEnabled && rand() > 0.4) {
    const emoji = pick(EMOJIS, rand)
    result = result.trimEnd() + ' ' + emoji
  }

  return result
}

export function mutateSubject(
  subject: string,
  queueId: string,
  opts: MutationOptions = {}
): string {
  return mutateText(subject, queueId + '-subj', opts)
}

export function mutateHtmlBody(
  html: string,
  queueId: string,
  opts: MutationOptions = {}
): string {
  // Extract text nodes from HTML and mutate them, preserving tags
  // Simple approach: mutate only the text content between tags
  return html.replace(/>([^<]+)</g, (match, text: string) => {
    if (!text.trim()) return match
    const mutated = mutateText(text, queueId + '-html', opts)
    return `>${mutated}<`
  })
}

export function mutatePlainBody(
  plain: string,
  queueId: string,
  opts: MutationOptions = {}
): string {
  return mutateText(plain, queueId + '-plain', opts)
}
