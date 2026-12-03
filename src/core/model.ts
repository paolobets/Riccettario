/**
 * Modello dati della ricetta.
 *
 * Ispirato alla specifica Soustack (stack `quantified`, `structured`, `scaling@1`,
 * `timed`) con un'estensione nostra: la modalità `sublinear` per sale, spezie e
 * lieviti, e la scalatura "pivot" (si cambia un ingrediente e il resto segue).
 */

/** Unità di misura supportate. La stringa vuota indica "senza unità" (es. 2 uova). */
export type Unit =
  | 'g'
  | 'kg'
  | 'ml'
  | 'l'
  | 'cucchiaio'
  | 'cucchiaino'
  | 'tazza'
  | 'bicchiere'
  | 'pizzico'
  | 'pz'
  | 'bustina'
  | 'foglia'
  | 'spicchio'
  | 'rametto'
  | 'fetta'
  | 'q.b.'
  | ''

export interface Quantity {
  amount: number
  unit: Unit
}

/** Regola di scalatura di un ingrediente. */
export type ScalingRule =
  /** Moltiplicato per il fattore (default). */
  | { mode: 'linear' }
  /** Non cambia mai (1 foglia di alloro, la teglia). */
  | { mode: 'fixed' }
  /** Scala a incrementi interi: uova, fette, spicchi. */
  | {
      mode: 'discrete'
      step?: number
      rounding?: 'nearest' | 'ceil' | 'floor'
      min?: number
      max?: number
    }
  /** Solo informativo, non si scala meccanicamente ("sale q.b."). */
  | { mode: 'toTaste' }
  /** Percentuale rispetto a un ingrediente base (percentuali del panettiere). */
  | { mode: 'bakersPercent'; percent: number; of: string }
  /**
   * Cresce meno che linearmente: quantità × fattore^esponente.
   * Con esponente 0.8 raddoppiare la ricetta porta il sale a ~1.74×.
   */
  | { mode: 'sublinear'; exponent?: number }

export type ScalingMode = ScalingRule['mode']

export interface Ingredient {
  /** Identificatore stabile, usato nei passaggi come `{id}`. */
  id: string
  name: string
  quantity?: Quantity
  /** Nota libera: "a temperatura ambiente", "tritato". */
  note?: string
  scaling?: ScalingRule
  /** Sezione di appartenenza (impasto, farcitura, ...). */
  section?: string
  optional?: boolean
}

export type StepType = 'prep' | 'cook' | 'rest' | 'wait' | 'serve'

export interface Timer {
  minutes: number
  label?: string
}

export interface Step {
  id: string
  /**
   * Testo del passaggio. I riferimenti agli ingredienti si scrivono `{id}`
   * (resa: "500 g di farina") oppure `{id|nome}` (resa: solo "farina").
   */
  text: string
  type?: StepType
  /** Durata indicativa in minuti, mostrata nella panoramica. */
  durationMin?: number
  temperatureC?: number
  equipment?: string[]
  /** Timer avviabile in modalità assistita. I timer non scalano. */
  timer?: Timer
  section?: string
  /** Passaggio che può iniziare mentre un altro è in corso (es. durante un riposo). */
  parallelWith?: string
}

export interface Yield {
  amount: number
  unit: string
}

/** Teglia o stampo per cui è scritta la ricetta: cambiandola il fattore è il rapporto tra le aree. */
export type Pan = { shape: 'round'; diameterCm: number } | { shape: 'rect'; widthCm: number; lengthCm: number }

/** Porzioni (persone), teglie, stampi da lievitati o pezzi da tot grammi (pizze, panetti). */
export type DosingMode = 'servings' | 'pans' | 'molds' | 'pieces'

/** Tipi di impasto con il loro indice di carico, vedi `DOUGH_TYPES` in pan.ts. */
export type DoughType = 'pizzaTeglia' | 'pizzaAlta' | 'napoletana' | 'romana' | 'focaccia' | 'genovese' | 'pinsa'

export interface Dosing {
  mode: DosingMode
  /** Solo per le teglie: indice di carico da usare se la ricetta non ha una teglia. */
  dough?: DoughType
  /** Solo per i pezzi: grammi di impasto per pezzo. */
  pieceGrams?: number
}

export const DOSING_MODE_LABELS: Record<DosingMode, string> = {
  servings: 'Porzioni',
  pans: 'Teglie',
  molds: 'Stampi',
  pieces: 'Pezzi',
}

/** Dati dell'etichetta da stampare, oltre a ciò che si ricava dagli ingredienti. */
export interface LabelInfo {
  /** Allergeni confermati a mano; se assente valgono quelli riconosciuti dai nomi. */
  allergens?: string[]
  /** "Può contenere tracce di …" */
  mayContain?: string
  netWeight?: string
  storage?: string
  producer?: string
  /** Giorni di durata dalla produzione, per la data di scadenza. */
  shelfLifeDays?: number
  /** Testo libero in fondo all'etichetta (consigli, modo d'uso, dediche). */
  notes?: string
  /** Dicitura facoltativa sulla produzione (es. "Prodotto artigianale, preparato in casa"). */
  statement?: string
  /** Se la dicitura va stampata: si può tenere il testo e spegnerla. */
  showStatement?: boolean
  /**
   * Testo da stampare al posto del nome dell'ingrediente, solo sull'etichetta.
   * Chiave: nome normalizzato (`normalizeIngredientName`), come per l'unione dei doppioni.
   */
  ingredientTexts?: Record<string, string>
  /** Ingredienti che la ricetta non ha ma vanno in etichetta (la glassa di un panettone). */
  extraIngredients?: LabelExtra[]
}

/** Ingrediente aggiunto solo all'etichetta; i grammi sono per la ricetta a fattore ×1. */
export interface LabelExtra {
  /** Identificativo stabile della riga (assente nei dati salvati prima del 03/12/2026). */
  id?: string
  name: string
  grams?: number
}

/** Origine di una sezione copiata da una Base (vedi `src/core/bases.ts`). */
export interface BaseCopy {
  /** Nome della sezione nella ricetta ("Pasticcera", "Pasticcera (2)"). */
  section: string
  baseId: string
  /** Impronta del contenuto della Base al momento della copia (baseFingerprint). */
  baseVersion: string
  /** Quantità chiesta: 300 g, oppure 2 dosi ({ amount: 2, unit: '' }). */
  quantity: Quantity
  /** Prefisso degli id copiati; '' quando gli id sono quelli della Base (Salva come Base). */
  prefix: string
  /** Impronta della sezione appena copiata (sectionFingerprint), per capire se è stata modificata. */
  copied: string
  /** Sottosezioni create dalla copia ("Crostata pronta: Crema"), quando la Base aveva sezioni sue. */
  inner?: string[]
}

export interface Recipe {
  id: string
  title: string
  description?: string
  /** Porzioni per cui sono scritte le quantità. */
  servings: number
  /** Resa totale di riferimento (es. 800 g di impasto), opzionale. */
  yield?: Yield
  /** Teglia di riferimento, opzionale: abilita la scalatura per teglia. */
  pan?: Pan
  /** Come si ragiona sulle dosi, scelto da chi scrive la ricetta. Se manca si deduce dal titolo. */
  dosing?: Dosing
  /** Segnata con la stella. */
  favorite?: boolean
  label?: LabelInfo
  tags: string[]
  sections?: string[]
  ingredients: Ingredient[]
  steps: Step[]
  /** Sezioni copiate da una Base, con la loro origine. */
  baseCopies?: BaseCopy[]
  notes?: string
  source?: string
  createdAt: string
  updatedAt: string
}

export const SCALING_MODE_LABELS: Record<ScalingMode, string> = {
  linear: 'Lineare',
  sublinear: 'Sub-lineare (sale, spezie, lievito)',
  discrete: 'A pezzi interi (uova, fette)',
  fixed: 'Fissa (non cambia)',
  toTaste: 'Quanto basta',
  bakersPercent: '% del panettiere',
}

export const STEP_TYPE_LABELS: Record<StepType, string> = {
  prep: 'Preparazione',
  cook: 'Cottura',
  rest: 'Riposo',
  wait: 'Attesa',
  serve: 'Servizio',
}

export const UNITS: Unit[] = [
  'g',
  'kg',
  'ml',
  'l',
  'cucchiaio',
  'cucchiaino',
  'tazza',
  'bicchiere',
  'pizzico',
  'pz',
  'bustina',
  'foglia',
  'spicchio',
  'rametto',
  'fetta',
  'q.b.',
  '',
]

/** Genera un id leggibile a partire dal nome: "Farina 00" → "farina-00". */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function newId(prefix = ''): string {
  const rand =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10)
  return prefix ? `${prefix}-${rand}` : rand
}
