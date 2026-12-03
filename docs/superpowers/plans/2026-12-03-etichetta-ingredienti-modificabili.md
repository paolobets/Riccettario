# Etichetta: ingredienti modificabili e aggiunti — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sull'etichetta si può riscrivere il testo di ogni ingrediente e aggiungere ingredienti che la ricetta non ha, con allergeni ricalcolati sul testo stampato.

**Architecture:** Due campi facoltativi in `LabelInfo`; una nuova funzione pura `labelEntries` in `src/core/label.ts` applica testi e aggiunte sopra `labelIngredients`; la pagina `LabelPage` usa `labelEntries` per anteprima e allergeni e ha una sezione nuova per modificarli.

**Tech Stack:** React + TypeScript + Vite, Dexie, Vitest, pnpm.

**Spec:** `docs/superpowers/specs/2026-12-03-etichetta-ingredienti-modificabili-design.md`

## Global Constraints

- La ricetta non si tocca: nomi, spesa, scalatura invariati.
- Nessuna migrazione: i campi nuovi sono facoltativi, le etichette vecchie si leggono come prima.
- Allergeni ricalcolati sul testo stampato (`detectAllergens(testo)`), non sull'unione con il nome originale.
- Grassetto sull'intera voce con allergeni, come oggi.
- Testi UI in italiano, stile dei testi già presenti nella pagina.

## Review Focus

1. Etichetta salvata con allergeni scelti a mano (`info.allergens` presente) e poi aggiunta una voce con allergene nuovo: l'allergene non si spunta da solo ma deve comparire in arancio (riconosciuto ma non confermato) nella sezione Allergeni — test: `collectAllergens(labelEntries(...))` include l'allergene della voce aggiunta.
2. Testo riscritto con parentesi: le parentesi restano sull'etichetta (oggi `labelIngredients` le toglie dal nome) — test in Task 1.
3. Testo riscritto vuoto o solo spazi: vale il nome della ricetta — test in Task 1.
4. Fattore ×2: i grammi di una voce aggiunta raddoppiano e l'ordine per peso segue — test in Task 1.
5. Ingrediente tolto dalla ricetta: il suo testo sparisce dal dato al salvataggio (`pruneLabelInfo`) — test in Task 1.

---

### Task 1: Dati e calcolo

**Files:**
- Modify: `src/core/model.ts` (interfaccia `LabelInfo`, ~riga 129)
- Modify: `src/core/label.ts`
- Test: `src/core/__tests__/label.test.ts`

**Interfaces:**
- Produces:
  - in `LabelInfo`: `ingredientTexts?: Record<string, string>` (chiave = `normalizeIngredientName(nome)`), `extraIngredients?: LabelExtra[]`
  - `export interface LabelExtra { name: string; grams?: number }` in `model.ts`
  - `export interface LabelEntry extends LabelItem { key: string; recipeName: string | null }` — `key` = nome normalizzato per gli ingredienti della ricetta, `extra:<indice>` per le aggiunte; `recipeName` = nome dopo l'unione dei doppioni (quello che mostra oggi `labelIngredients`), `null` per le aggiunte
  - `export function labelEntries(items: LabelItem[], info: LabelInfo | undefined, factor: number): LabelEntry[]`
  - `export function pruneLabelInfo(info: LabelInfo, keys: string[]): LabelInfo` — toglie da `ingredientTexts` le chiavi non in `keys` e i testi vuoti, toglie da `extraIngredients` le voci con nome vuoto; campi rimasti vuoti diventano `undefined`

- [ ] **Step 1: Scrivi i test (falliscono)** in un nuovo `describe('ingredienti modificati in etichetta')`, usando la ricetta `frolla` già nel file:

```ts
it('sostituisce il testo, tiene le parentesi e ricalcola gli allergeni', () => {
  const e = labelEntries(labelItems(frolla, 1), { ingredientTexts: { zucchero: 'zucchero (con vino)' } }, 1)
  const z = e.find((x) => x.key === 'zucchero')!
  expect(z.name).toBe('zucchero (con vino)')
  expect(z.recipeName).toBe('zucchero')
  expect(z.allergens).toEqual(['solfiti'])
})
it('pasta riscritta come pasta di mandorle perde il glutine', () => {
  const r = { ...frolla, ingredients: [{ id: 'p', name: 'pasta', quantity: { amount: 100, unit: 'g' } }] }
  const e = labelEntries(labelItems(r, 1), { ingredientTexts: { pasta: 'pasta di mandorle' } }, 1)
  expect(e[0]!.allergens).toEqual(['frutta_a_guscio'])
})
it('testo vuoto o di soli spazi vale il nome della ricetta', () => {
  const e = labelEntries(labelItems(frolla, 1), { ingredientTexts: { burro: '   ' } }, 1)
  expect(e.find((x) => x.key === 'burro')!.name).toBe('burro')
})
it('le voci aggiunte entrano per peso, scalate dal fattore, con i loro allergeni', () => {
  const info = { extraIngredients: [{ name: 'glassa (zucchero, albume, mandorle)', grams: 100 }, { name: 'granella' }] }
  const e1 = labelEntries(labelItems(frolla, 1), info, 1)
  // farina 250, burro 125, glassa 100, zucchero 75, uovo 55, granella senza grammi
  expect(e1.map((x) => x.key)).toEqual(['farina 00', 'burro', 'extra:0', 'zucchero', 'uovo', 'extra:1'])
  const glassa = e1.find((x) => x.key === 'extra:0')!
  expect(glassa.recipeName).toBeNull()
  expect(glassa.allergens).toEqual(['uova', 'frutta_a_guscio'])
  const e2 = labelEntries(labelItems(frolla, 2), info, 2)
  expect(e2.find((x) => x.key === 'extra:0')!.grams).toBe(200)
  expect(collectAllergens(e1)).toContain('frutta_a_guscio')
})
it('le voci aggiunte senza nome non compaiono', () => {
  expect(labelEntries(labelItems(frolla, 1), { extraIngredients: [{ name: '  ' }] }, 1).some((x) => x.key.startsWith('extra:'))).toBe(false)
})
it('pruneLabelInfo toglie testi orfani o vuoti e aggiunte senza nome', () => {
  const p = pruneLabelInfo({ notes: 'n', ingredientTexts: { burro: 'burro di panna', sparito: 'x', zucchero: '' }, extraIngredients: [{ name: '' }] }, ['burro', 'zucchero'])
  expect(p).toEqual({ notes: 'n', ingredientTexts: { burro: 'burro di panna' }, extraIngredients: undefined })
})
```

- [ ] **Step 2:** `pnpm test src/core/__tests__/label.test.ts` → FAIL (`labelEntries` non esportata).

- [ ] **Step 3: Implementa** in `label.ts`: `labelEntries` parte da `labelIngredients(items)`, per ogni voce `key = normalizeIngredientName(voce.name)`, testo = `info.ingredientTexts[key]?.trim()`; se c'è, `name = testo` e `allergens = detectAllergens(testo)`. Aggiunte con nome non vuoto → `{ name, grams: grams != null ? grams * factor : null, allergens: detectAllergens(name), toTaste: false, key: 'extra:' + indice originale, recipeName: null }`. Riordina tutto con `sortByWeight` (renderla generica `<T extends LabelItem>(items: T[]): T[]`). Esporta `LabelEntry`, `labelEntries`, `pruneLabelInfo`; assicurati che `src/core/index.ts` le riesporti se fa export espliciti.

- [ ] **Step 4:** `pnpm test` → tutti PASS; `pnpm typecheck` → nessun errore.

- [ ] **Step 5: Commit** — `git add src/core && git commit -m "Etichetta: testi degli ingredienti e voci aggiunte nel calcolo"`

### Task 2: Pagina Etichetta

**Files:**
- Modify: `src/app/pages/LabelPage.tsx`

**Interfaces:**
- Consumes: `labelEntries`, `LabelEntry`, `pruneLabelInfo`, `LabelExtra` dal Task 1.

- [ ] **Step 1: Calcolo in pagina.** Sostituisci `ingredients = labelIngredients(items)` con `entries = labelEntries(items, info ?? undefined, factor)` (dentro `useMemo` con `[items, info, factor]`), e `detected = collectAllergens(entries)`. L'anteprima usa `entries` al posto di `ingredients` (stessa resa: grassetto se `allergens.length > 0`).

- [ ] **Step 2: Salvataggio.** In `save()` applica `pruneLabelInfo(clean, labelIngredients(items).map((i) => normalizeIngredientName(i.name)))` prima di `saveRecipe` (importa `normalizeIngredientName` da `@/core` o da `@/core/shopping`, come già esportato).

- [ ] **Step 3: Sezione «Ingredienti in etichetta»** tra Anteprima e Allergeni, con `className="rule space-y-3 pt-4 print:hidden"` come le altre:
  - testo d'aiuto: «Riscrivi un ingrediente per dare più dettaglio, o aggiungine uno che la ricetta non ha. Vale solo per l'etichetta: la ricetta non cambia.»
  - per ogni voce con `recipeName !== null`: etichetta = `recipeName`, `<input>` con `value={info.ingredientTexts?.[key] ?? ''}`, `placeholder={recipeName}`; pulsante icona «Torna al nome della ricetta» (svuota la chiave) visibile solo se il testo c'è
  - sottotitolo «Aggiunti»; per ogni `info.extraIngredients[i]`: input testo (`placeholder="glassa (zucchero, albume)"`), input numero grammi (`min=0`, vuoto = `undefined`, etichetta «g»), pulsante «Togli»
  - pulsante `btn-secondary` «Aggiungi ingrediente» che appende `{ name: '' }`
  - tutte le modifiche passano da `persist(...)`; su telefono le righe vanno a capo (grid a una colonna sotto `sm`), campi alti almeno `min-h-10`.

- [ ] **Step 4:** `pnpm typecheck && pnpm test && pnpm build` → tutto verde.

- [ ] **Step 5: Prova dal vivo** con `pnpm dev` (porta 5199) su una ricetta di prova: riscrivi «zucchero» con un testo con parentesi, aggiungi «glassa (zucchero, albume, mandorle)» con 80 g; controlla in anteprima ordine, grassetto, parentesi, allergeni riconosciuti; salva, ricarica la pagina, i dati ci sono; con `?f=2` la glassa cambia posto se serve; svuota il campo → torna il nome della ricetta.

- [ ] **Step 6: Commit** — `git add src/app/pages/LabelPage.tsx && git commit -m "Etichetta: sezione per riscrivere e aggiungere ingredienti"`
