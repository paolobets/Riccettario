# Etichetta: ingredienti modificabili e aggiunti — design

Data: 2026-12-03 · Dimensione: piccola modifica

## Perché

Paolo stampa l'etichetta da attaccare alle confezioni (HACCP). L'elenco ingredienti viene dai nomi della
ricetta, che spesso sono troppo brevi per l'etichetta ("canditi" invece di "canditi d'arancia (scorza
d'arancia, zucchero, sciroppo di glucosio)"), e non c'è modo di mettere in etichetta qualcosa che la
ricetta non contiene (la glassa di un panettone glassato).

## Obiettivi

1. Riscrivere, solo sull'etichetta, il testo di ogni ingrediente calcolato dalla ricetta.
2. Aggiungere ingredienti che la ricetta non ha, con grammi facoltativi.
3. Gli allergeni si riconoscono dal testo che finisce stampato, anche per gli ingredienti aggiunti.

## Non obiettivi

- Non si tocca la ricetta: nomi, lista della spesa, scalatura restano come sono.
- Niente "dizionario" condiviso tra ricette: il dettaglio vale per l'etichetta di quella ricetta.
- Niente modifica dei titoletti fissi ("Ingredienti", "Prodotto il", …) né del titolo.

## Anti-obiettivi

- Un allergene presente nel testo stampato che non esce in grassetto.
- Una modifica che sparisce in silenzio quando si cambia formato o fattore.

## Approcci considerati

- **A. Modifiche solo sull'etichetta (scelto da Paolo).** Testo per ingrediente e voci aggiunte salvati in
  `recipe.label`, come peso netto e note. Ricetta intatta. Limite: lo stesso dettaglio va riscritto in
  ogni ricetta.
- B. Campo "nome in etichetta" sull'ingrediente nella ricetta: tocca l'editor e non copre la glassa,
  quindi servirebbe comunque A.
- C. Elenco ingredienti scritto a mano al posto di quello calcolato: si perdono ordine per peso e
  aggiornamento con la ricetta. Scartato.

## Design

**Dati** (`LabelInfo` in `src/core/model.ts`), entrambi facoltativi, nessuna migrazione:

- `ingredientTexts?: Record<string, string>` — chiave = nome normalizzato (`normalizeIngredientName`,
  la stessa usata per unire i doppioni), valore = testo da stampare.
- `extraIngredients?: { name: string; grams?: number }[]` — voci aggiunte; i grammi sono riferiti alla
  ricetta a fattore ×1.

**Calcolo** (`src/core/label.ts`): `labelIngredients(items, info?)`

- dopo l'unione dei doppioni, se c'è un testo per quella chiave sostituisce il nome (senza togliere le
  parentesi, che qui sono volute) e gli allergeni si ricalcolano su quel testo;
- le voci aggiunte entrano come `LabelItem` con grammi × fattore, allergeni dal loro testo, poi si
  riordina tutto per peso (le aggiunte senza grammi vanno dopo quelle pesate e prima dei q.b.);
- `collectAllergens` lavora sull'elenco finale, così gli allergeni "riconosciuti" della pagina includono
  le aggiunte e i testi riscritti.

**Pagina** (`src/app/pages/LabelPage.tsx`): nuova sezione "Ingredienti in etichetta", tra Anteprima e
Allergeni.

```
Ingredienti in etichetta
  farina 00      [farina di grano tenero tipo 00        ] ↺
  canditi        [canditi d'arancia (scorza, zucchero…) ] ↺
  burro          [                                      ]   (vuoto = nome della ricetta)
  Aggiunti
  [glassa (zucchero, albume, mandorle)] [ 80 ] g   ✕
  [+ Aggiungi ingrediente]
```

Il campo vuoto usa il nome della ricetta (mostrato come segnaposto); ↺ svuota. Si salva con "Salva nella
ricetta" e con "Stampa", come gli altri dati. L'anteprima si aggiorna mentre scrivi.

## Scelte mie (da controllare)

- Allergeni ricalcolati **sul testo stampato**, non sull'unione con il nome originale: se "pasta" diventa
  "pasta di mandorle" il glutine sparisce e compare la frutta a guscio. La scelta a mano nella sezione
  Allergeni resta l'ultima parola.
- Il grassetto resta **sull'intera voce** che contiene un allergene, come oggi.
- Se un ingrediente viene tolto dalla ricetta, il suo testo personalizzato resta salvato ma non si vede;
  si pulisce al salvataggio successivo.
- Il testo personalizzato non viene accorciato: se sfora, scatta l'avviso di sforamento già esistente.

## Lasciato a chi costruisce

Disposizione esatta dei campi su telefono, test in `src/core/__tests__/label.test.ts` per sostituzione,
aggiunte, ordine e allergeni.
