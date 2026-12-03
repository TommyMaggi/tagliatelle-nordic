# AsOfAudit — Certificazione Forense del Web "Com'era alla Data X"

> **Pitch in una frase:** Un revisore AI che ricostruisce e certifica ciò che un sito aziendale, un listino o una policy dichiaravano esattamente a una data passata, emettendo un dossier verificabile tramite chiave di licenza.

---

## Il Problema & Casi Reali
Quando scoppia un contenzioso contrattuale, un chargeback B2B o un audit regolatorio (oggi reso più severo dall'**EU AI Act 2026**), provare cosa dichiarava una pagina prezzi, una privacy policy o i Termini di Servizio di un fornitore mesi prima richiede settimane di perizie manuali.

* **Casi reali:** dal patteggiamento da **$150M di Adobe** sui termini di abbonamento online ai cambi silenziosi di clausole AI nei ToS SaaS (es. Zoom/Adobe), fino alle PMI che perdono cause da **$50k–$250k** perché sovrascrivendo il sito non riescono a dimostrare in giudizio quale versione fosse live al momento della firma.
* **Chi paga:** Team legali, IP e Risk/GRC di aziende software, fintech ed e-commerce B2B per singoli dossier certificati (*"Time-Locked Evidence Bundle"*), verifiche pre-acquisizione (M&A) e audit di compliance.

---

## Modello di Ricavo (CREEM)
* **Pay-per-Audit:** **$29** una tantum per singolo dossier certificato.
* **Pacchetti Prepagati (Customer Credits):** **$99 per 5 audit** (ideale per team legali/GRC e per uso programmatico/agentico).
* **Certificato Verificabile via License Key:** ogni dossier emette automaticamente una **CREEM License Key** validabile pubblicamente tramite endpoint proxy lato server (`validate-license`), senza mai esporre la API key CREEM al client.

---

## Come Spremere Keenable e CREEM al Massimo (Le Figate per i Punti)

### Keenable: mosse da Power User
* **Timeline Gratuita Anti-`not_captured`:** `/v1/time-machine/versions` costa **$0** (`fetch.time_machine_versions`) e restituisce solo i timestamp `acquired_at` senza scaricare testo. Usandolo con `collapse: "month"` (o `"week"`), disegniamo una timeline interattiva degli snapshot *realmente esistenti* prima ancora che il giudice clicchi: azzeriamo il rischio di `not_captured` in demo e passiamo al `/fetch` esattamente l'`acquired_at` scelto.
* **Live Unit Economics Ticker:** ogni chiamata Time Machine restituisce un oggetto `usage` con il costo esatto in dollari (`total.amount_decimal`). Mostriamo in tempo reale nella UI la metrica reale della chiamata appena eseguita: *Costo Keenable: $0.008 (2 pagine) → Prezzo CREEM: $29.00 → Margine lordo reale: 99,97%*.
* **Catena di Custodia (`session_id` + `X-Request-Id`):** raggruppiamo tutte le chiamate di un singolo audit sotto lo stesso `session_id` (header `X-Keenable-Session-Id`) e salviamo gli `X-Request-Id` restituiti da Keenable dentro il certificato finale. Non è un riassunto AI, è un reperto tracciabile fino all'infrastruttura di acquisizione.
* **Contesto Zero-Leakage (`/time-machine/search`):** oltre al diff della singola pagina, lanciamo una ricerca storica con `as_of` e `include_domains` (1 dominio per chiamata) per estrarre blog post, annunci o changelog pubblicati *prima* della data scelta, garantendo zero contaminazione futura.

### CREEM: da semplice paywall a pezzo core del prodotto
* **License Key = Certificato Crittografico Pubblico:** al webhook `checkout.completed`, generiamo il dossier, calcoliamo l'hash `SHA-256` dell'intero bundle (testo `as_of`, testo live, diff, `acquired_at` e `X-Request-Id` Keenable) e lo leghiamo alla **CREEM License Key** emessa. Sulla pagina pubblica `/verify` chiunque (un avvocato o un giudice in sala) incolla la chiave: il backend esegue `validate-license` lato server e mostra il badge verde con l'hash verificato.
* **Agent-to-Agent Commerce (HTTP 402 / "Agent Mode"):** esponiamo un endpoint API/MCP dedicato agli agenti. In 20 secondi di demo mostriamo un secondo agente AI (es. un *M&A Due Diligence Agent*) che richiede un audit, incontra il paywall CREEM, paga autonomamente scalando **Customer Credits** prepagati, riceve la License Key valida e ingerisce il JSON certificato nel suo ragionamento.

### Boost Infrastrutturale (Opzionale): Verda Inference API
* L'analisi diff clausola per clausola gira su **Verda Inference API** (cloud AI europeo sovrano a Helsinki con modelli open-weight), con Claude come fallback istantaneo via env var (`LLM_PROVIDER=verda|claude`): argomento di vendita reale sulla sovranità dei dati per l'EU AI Act + idoneità automatica al bounty Verda con 15 minuti di setup.

---

## Test di Rimozione
* **Senza Keenable Time Machine:** un LLM non può provare che un testo esistesse prima di una certa data né eliminare il data leakage dal futuro.
* **Senza CREEM:** mancano sia la riscossione fiscale globale e i crediti per l'acquisto agentico, sia l'infrastruttura di License Keys validabili che trasforma un PDF in un certificato forense verificabile da terzi.

---

## Momento Wow della Demo (90 secondi)
1. Un giudice propone dal vivo un dominio noto (es. pagina prezzi o Termini di Servizio) e una data passata del 2024 o 2025.
2. L'app interroga `/v1/time-machine/versions` ($0) e mostra la **timeline reale degli snapshot**.
3. Genera il **diff clausola per clausola** tra quella data e oggi (con citazioni esatte, contesto da `/time-machine/search` e **Live Unit Economics Ticker**).
4. Sblocca il dossier tramite **CREEM**, rilascia la **License Key** legata all'hash `SHA-256` + `X-Request-Id` e la verifica all'istante sulla pagina pubblica `/verify`.
5. **Colpo di teatro finale (20 sec):** un secondo agente AI compra e valida un dossier in autonomia via API scalando Customer Credits CREEM.

---

## Piano MVP in 8 Ore (4 Sviluppatori)

| Stream | Responsabilità | Deliverable Principali |
| :--- | :--- | :--- |
| **1. Backend Core & Keenable/LLM** | Pipeline storica e analisi AI | Wrapper REST su `time-machine/versions`, `time-machine/fetch`, `fetch` live e `time-machine/search` (con `session_id` e `X-Request-Id`); diff clause-by-clause via Verda Inference API (+ fallback Claude); calcolo `SHA-256` e lettura `usage.total.amount_decimal`. |
| **2. CREEM & Agentic Flow** | Monetizzazione, chiavi e Agent Mode | Setup prodotto one-time ($29 + License Key) e pack Customer Credits ($99/5) su `test-api.creem.io`; webhook `checkout.completed`; endpoint proxy `/api/verify` (`validate-license`); endpoint/script Buyer Agent per acquisto autonomo. |
| **3. Frontend UI/UX** | Interfaccia audit e verifica | Input URL + timeline interattiva `/versions` + date picker `as_of`; vista diff a due colonne con badge clausole critiche; **Live Unit Economics Ticker**; pagina pubblica `/verify` con verifica chiave e catena di custodia. |
| **4. Integration, Demo & Pitch** | Affidabilità e storytelling | Fallback su `query_time` di `/v1/search`; 2 casi reali pre-testati (es. ToS/Pricing SaaS); test end-to-end; video backup da 2 minuti e post summary su Discord per Verda. |

---

## Ipotesi Più Rischiosa & Test nei Primi 30 Minuti (Go/No-Go)
* **Rischio:** Time Machine è disattivato di default (`403 Feature not enabled`).
* **Azione immediata (T+0 → T+30 min):** lanciare subito una chiamata `POST /v1/time-machine/versions` per ottenere l'`X-Request-Id` e richiedere allo staff Keenable presente a Startup Sauna l'abilitazione dell'organizzazione. Appena attiva, testare `/versions` su 5 domini reali ad alto impatto (ToS/Pricing) per confermare la densità degli snapshot.

---

## Posizionamento & Affollamento
* **Affollamento stimato:** **Basso (<10%)** — la maggior parte dei team si limiterà a Search/Fetch standard ignorando Time Machine e usando CREEM solo come checkout base senza License Key crittografiche né acquisto Agent-to-Agent.
* **Fonti e riferimenti:** Keenable Time Machine API, CREEM Licenses & Customer Credits, contesto normativo EU AI Act 2026.