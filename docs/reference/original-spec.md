# Language Transfer Spanish: Interactive Web App & Drill Generator Master Specification

## 1. Project Overview & Pedagogical Core

This specification outlines the architecture, data models, group curriculum breakdown, and prompt-generation instructions for an interactive web application designed to accompany Mihalis Eleftheriou's **Language Transfer (Spanish)** 90-track audio course.

### The "Thinking Method" Mechanics
Language Transfer teaches Spanish not through rote memorization or conjugation tables, but through **generative pattern transformation**. Students use English-Spanish cognate rules and logical anchors to build sentences in real time.

### The Problem This Application Solves
Audio tracks are necessarily brief, offering only 3 to 5 translation challenges per concept to avoid bloating track length. Students require **volume** (Schaum's Outline-style cumulative drills) to turn deliberate, step-by-step mental construction into rapid muscle memory.

### The Sacred Cumulative Principle
When generating practice drills for **Group $N$**, the generator **MUST NOT** use any grammar rule, verb form, tense, or vocabulary item introduced in **Group $N+1$ or beyond**. Exercises must strictly reflect the exact accumulative knowledge pool available up to that point in the course.

---

## 2. Data Models & JSON Schema

The web application relies on two primary data entities: **Group Metadata** (which defines the active rule set, feeder vocabulary, and constraints) and **Exercise Items** (the actual prompts presented to the user).

### TypeScript Interfaces

```typescript
// Group Metadata Interface
export interface LanguageTransferGroup {
  groupId: string; // e.g., "LT-ES-GRP-01"
  groupNumber: number; // 1 to 11
  title: string; // e.g., "Foundations & Cognate Engines"
  trackRange: {
    startTrack: number; // e.g., 1
    endTrack: number; // e.g., 6
  };
  focusDescription: string;
  coreRules: string[]; // List of active structural rules
  anchorWords: string[]; // High-frequency structural anchors (es, quiero, etc.)
  feederVocabulary: string[]; // Explicitly spoken words in audio tracks
  expansionCognates: string[]; // Words derivable via active transformation rules
  cumulativeConstraints: string[]; // What is strictly FORBIDDEN in this group
}

// Exercise Item Interface
export interface ExerciseItem {
  exerciseId: string; // e.g., "LT-ES-GRP01-001"
  groupId: string; // References LanguageTransferGroup.groupId
  maxTrackNumber: number; // Exact track by which all rules used were taught
  englishPrompt: string; // The English prompt to translate
  spanishTarget: string; // The canonical Spanish translation
  alternativeAcceptable: string[]; // Valid alternative phrasings (e.g., gender variants)
  conceptsTested: string[]; // Specific rules tested in this question
  breakdownNotes: string; // Pedagogical explanation of how to construct the sentence
}

// User Progress & Mastery Local Storage Model
export interface UserGroupProgress {
  groupId: string;
  totalAttempted: number;
  totalCorrect: number;
  masteryPercentage: number;
  learnedVocabCount: number;
  lastPracticedTimestamp: number;
}
```

### JSON Export Format Example

```json
{
  "group": {
    "groupId": "LT-ES-GRP-01",
    "groupNumber": 1,
    "title": "Foundations & Cognate Engines",
    "trackRange": { "startTrack": 1, "endTrack": 6 },
    "focusDescription": "Cognate transformations (-al, -ant/-ent, -tion, -ly, -ence/-ance) and foundational anchors.",
    "coreRules": [
      "English -al -> Spanish -al (stress end: normal -> norMAL)",
      "English -ant/-ent -> Spanish -ante/-ente (importante)",
      "English -tion -> Spanish -ción (ción = female noun; dropping -tion + -ar = verb)",
      "English -ly -> Spanish -mente (constantemente)",
      "English -ence/-ance -> Spanish -encia/-ancia (diferencia)"
    ],
    "anchorWords": ["es", "no es", "para mí", "de", "con", "quiero", "mañana"],
    "feederVocabulary": ["normal", "metal", "verbal", "verbo", "importante", "preparación", "preparar", "confirmación", "confirmar", "firmar", "diferencia", "intento", "intento"],
    "expansionCognates": ["legal", "ideal", "constantemente", "probablemente", "conveniente", "existencia", "incongruencia"]
  },
  "exercises": [
    {
      "exerciseId": "LT-ES-GRP01-001",
      "groupId": "LT-ES-GRP-01",
      "maxTrackNumber": 3,
      "englishPrompt": "Is it constantly legal for me?",
      "spanishTarget": "¿Es constantemente legal para mí?",
      "alternativeAcceptable": [],
      "conceptsTested": ["-ly to -mente", "cognate -al", "anchor es", "anchor para mí"],
      "breakdownNotes": "'Es' (is it) + 'constante' + 'mente' (constantly) + 'legal' (stressed on gal) + 'para mí' (for me)."
    }
  ]
}
```

---

## 3. Master Group Curriculum Breakdown (Tracks 1–90)

The 90 tracks of Language Transfer Spanish naturally cluster into **11 core conceptual groups**:

### **Group 1: Foundations & Cognate Engines (Tracks 1–6)**
* **Track Range**: 1 to 6
* **Core Rules**:
  * English `-al` $\rightarrow$ Spanish `-al` (stressed on last syllable: `norMAL`, `leGAL`, `ideAL`).
  * English `-ant / -ent` $\rightarrow$ Spanish `-ante / -ente` (`imporTANte`, `conveNIENte`).
  * English `-tion` $\rightarrow$ Spanish `-ción` (feminine noun: `la situación`).
  * Verb creation: Drop `-tion`, add `-ar` $\rightarrow$ infinitives (`preparación` $\rightarrow$ `preparar`, `confirmación` $\rightarrow$ `confirmar`).
  * English `-ly` $\rightarrow$ Spanish `-mente` (`normalmente`, `legalmente`, `constantemente`).
  * English `-ence / -ance` $\rightarrow$ Spanish `-encia / -ancia` (`diferencia`, `existencia`).
* **Anchor Words & Vocab**: `es` (is/it is), `no es` (it is not), `para mí` (for me), `de` (of/from), `con` (with), `mañana` (tomorrow), `quiero` (I want), `visitar` (to visit), `visitarlo` (to visit it/him), `intento` (I try), `intentar` (to try).
* **Constraints**: NO present tense subject conjugations yet beyond static forms `quiero` / `intento`. NO past/future tenses.

### **Group 2: Present Tense Mechanics & Handles (Tracks 7–16)**
* **Track Range**: 7 to 16
* **Core Rules**:
  * Infinitive endings: `-ar`, `-er`, `-ir`.
  * "I" present tense ending: drop infinitive ending, add `-o` (`hablo`, `como`, `vivo`, `intento`, `tolero`). Moving stress to penultimate syllable.
  * Present tense splits: `-ar` verbs use `/a/` vowel (`-a`, `-an`, `-as`), `-er/-ir` verbs use `/e/` vowel (`-e`, `-en`, `-es`).
  * Modal handles + infinitive: `voy a + inf` (I'm going to), `tengo que + inf` (I have to), `puedo + inf` (I can), `debo + inf` (I must), `quiero + inf` (I want to).
  * Direct Object Pronouns attached to infinitives or placed before conjugated verbs: `lo`, `la`, `los`, `las`, `me`, `te`.
* **Feeder Verbs**: `continuar`, `cancelar`, `considerar`, `comer`, `vivir`, `saber`, `venir`, `estar`, `hablar`, `necesitar`, `comprar`.

### **Group 3: Stem Changes & Vowel Splitting under Stress (Tracks 17–20)**
* **Track Range**: 17 to 20
* **Core Rules**:
  * Phonetic stress causes internal root vowels to split in present tense (except `nosotros` where stress falls on ending):
    * `e` $\rightarrow$ `ie`: `querer` $\rightarrow$ `quiero / quiere / quieren / quieres` (but `queremos`).
    * `e` $\rightarrow$ `ie`: `cerrar` $\rightarrow$ `cierro`, `pensar` $\rightarrow$ `pienso`, `perder` $\rightarrow$ `pierdo`, `preferir` $\rightarrow$ `prefiero` (we = `preferimos`).
    * `o` $\rightarrow$ `ue`: `poder` $\rightarrow$ `puedo`, `dormir` $\rightarrow$ `duermo`, `mostrar` $\rightarrow$ `muestra`.
* **Focus**: Mastering root stress mechanics vs. unstressed `nosotros` forms (`pensamos`, `cerramos`).

### **Group 4: Compound Past & Pronoun Stacking (Tracks 21–27)**
* **Track Range**: 21 to 27
* **Core Rules**:
  * Compound Past using `haber` + Past Participle:
    * Auxiliary `haber`: `he`, `has`, `ha`, `hemos`, `han`.
    * Past Participle: `-ar` $\rightarrow$ `-ado` (`hablado`); `-er/-ir` $\rightarrow$ `-ido` (`comido`, `tenido`).
  * Double Pronoun Placement & Reflexives:
    * `me`, `te`, `se`, `nos` + direct objects (`lo`, `la`, `los`, `las`).
    * Position: Before conjugated `haber` (`me lo ha comprado`) or attached to infinitive (`quiere dármelo`).

### **Group 5: The *Ser* vs. *Estar* Deep Dive (Tracks 28–33)**
* **Track Range**: 28 to 33
* **Core Rules**:
  * Two forms of "to be":
    * `estar` (`estoy`, `está`, `estás`, `estamos`, `están`): States, condition, location, temporary attributes.
    * `ser` (`soy`, `es`, `eres`, `somos`, `son`): Essential identity, origin, characteristic, nature.
  * Adjective meaning shifts: `estar listo` (to be ready) vs. `ser listo` (to be smart/clever); `estar bueno` vs. `ser bueno`.

### **Group 6: Continuous Action & Preposition Mechanics (Tracks 34–40)**
* **Track Range**: 34 to 40
* **Core Rules**:
  * Gerund / Continuous Action: `estar` + `-ando` (`-ar`) / `-iendo` (`-er/-ir`) $\rightarrow$ `estoy hablando`, `estamos comiendo`.
  * Indirect Object Pronouns: `le` / `les` (to/for him, her, you, them).
  * Unlearning English Preposition Traps: `enamorarse de` (fall in love with), `gracias por` (thanks for), `buscar` (look for - no preposition).

### **Group 7: Prepositional Mechanics, Relative Pronouns & Indirect Pronoun Positioning (Tracks 41–57)**
* **Track Range**: 41 to 57
* **Core Rules**:
  * Relative Pronouns: `lo que` (that which / what), `lo de` (the matter of / the thing about).
  * The Phonetic Pronoun Rule: `le lo` $\rightarrow$ `se lo` (cannot have two `l` pronouns together).
  * Reflexive `se` for accidental events: `se me cerró` (it closed on me / I accidentally closed it).

### **Group 8: The Preterite / "Dot in the Past" (Tracks 58–66)**
* **Track Range**: 58 to 66
* **Core Rules**:
  * Preterite Tense (completed past actions / single events):
    * `-ar` verbs: `-é`, `-ó`, `-aste`, `-amos`, `-aron` (`hablé`, `habló`, `hablaron`).
    * `-er / -ir` verbs: `-í`, `-ió`, `-iste`, `-imos`, `-ieron` (`comí`, `comió`, `comieron`).
  * Contrast with Imperfect ("line in the past": `-aba` / `-ía`).

### **Group 9: The Subjunctive / "Mood Tense" (Tracks 67–79)**
* **Track Range**: 67 to 79
* **Core Rules**:
  * Present Subjunctive (swapping characteristic vowels):
    * `-ar` verbs adopt `/e/`: `hable`, `hablen`, `hables`, `hablemos`.
    * `-er / -ir` verbs adopt `/a/`: `coma`, `coman`, `comas`, `comamos`.
  * Triggers: Expressions of desire, uncertainty, commands, recommendation (`quiero que...`, `es important que...`, `no creo que...`).

### **Group 10: Past Subjunctive & Conditional Hypotheticals (Tracks 80–84)**
* **Track Range**: 80 to 84
* **Core Rules**:
  * Past Subjunctive: `-ra` endings derived from 3rd person preterite (`hablara`, `comiera`, `viera`).
  * Conditional Tense: Infinitive + `-ía` (`hablaría`, `comería`).
  * Hypothetical sentence building: "If X were true, Y would happen" (`Si lo viera, lo comprendería`).

### **Group 11: "Go" Verbs & Irregular Clean-up (Tracks 85–90)**
* **Track Range**: 85 to 90
* **Core Rules**:
  * Irregular Present "Go" verbs: `tener` $\rightarrow$ `tengo`, `venir` $\rightarrow$ `vengo`, `poner` $\rightarrow$ `pongo`, `salir` $\rightarrow$ `salgo`, `hacer` $\rightarrow$ `hago`, `decir` $\rightarrow$ `digo`.
  * Derivative verbs: `componer`, `suponer`, `imponer`, `prevenir`.
  * Metacognitive independent learning roadmap post-course.

---

## 4. Claude Code / LLM Developer Handoff Prompt

*Copy and paste the following prompt directly into Claude Code or your dev environment to generate exercises and implement the web app:*

```text
SYSTEM PROMPT FOR CLAUDE CODE / DEV ENGINE:

You are an expert full-stack developer and computational linguist specializing in Language Transfer (Spanish by Mihalis Eleftheriou). Your task is to build a web application and generate custom cumulative drill datasets based on the 11 Group Master Specification.

CRITICAL PEDAGOGICAL GENERATION DIRECTIVES:
1. STRICT CUMULATIVE CONSTRAINTS: When generating exercises for Group N, you MUST ONLY use rules, grammar forms, and vocabulary introduced in Groups 1 through N. NEVER leak rules or words from Group N+1.
2. LATIN COGNATE EXPANSION: You may generate prompts using valid English cognates that transform via rules established in or before Group N, even if that specific word wasn't explicitly spoken in the audio lesson (e.g., using 'legalmente' in Group 1 because '-al' and '-mente' are active).
3. EXERCISE STRUCTURE: Every exercise JSON object must strictly match the ExerciseItem interface:
   - exerciseId: Unique string ID (e.g., "LT-ES-GRP02-014")
   - groupId: String matching target group (e.g., "LT-ES-GRP-02")
   - englishPrompt: Natural English sentence to be translated.
   - spanishTarget: Canonical Spanish translation.
   - alternativeAcceptable: Array of valid alternative translations.
   - conceptsTested: Array of specific rule tags.
   - breakdownNotes: Step-by-step cognitive construction guide.

APPLICATION ARCHITECTURE REQUIREMENTS:
- Standard React/TypeScript web app (or Next.js/Vite).
- Group Selection Screen displaying Group titles, track ranges, active rules, and mastery stats.
- Drill Engine featuring:
  - English prompt presentation.
  - User text input or reveal-and-self-grade toggle.
  - Instant validation with fuzzy accent tolerance options.
  - Step-by-step breakdown modal explaining the cognitive derivation.
- Progress Tracking stored in localStorage (score history, accuracy %, drill streaks, weak rule tagging).

Generate a complete JSON dataset of 15 drills for Group 1 and Group 2 as a starter data file (`/src/data/group_drills.json`), along with the React UI components.
```

---

## 5. Web App Architecture & UI/UX Guidelines

To deliver a smooth user experience, the web application should follow these UI/UX specifications:

1. **Dashboard / Group Selector**:
   * Displays all 11 Groups as interactive modules.
   * Highlights core rules and feeder vocabulary for each group.
   * Tracks local user completion state (% mastery, drills completed).

2. **Interactive Drill Interface**:
   * **Prompt Display**: Clean, bold English prompt.
   * **Input Mode**:
     * *Mode A (Interactive Typing)*: Text box with custom buttons for Spanish accents (`á`, `é`, `í`, `ó`, `ú`, `ñ`, `¿`).
     * *Mode B (Audio Method Self-Check)*: "Think & Reveal" button showing the Spanish target + breakdown, allowing the user to self-rate ("Got it" vs. "Need practice").
   * **Cognitive Breakdown Reveal**: Expanding accordion showing how the sentence is assembled from base rules (e.g., `Voy a` [handle] + `continuar` [infinitive] + `constantemente` [adverb]).

3. **Storage & Analytics**:
   * Uses browser `localStorage` to save user progress per Group.
   * Logs missed concept tags so users can choose to drill "Weakest Concepts across Groups".
