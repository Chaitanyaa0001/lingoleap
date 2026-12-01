"""Lesson generation and answer checking.

Ported from frontend/lib/exercises.ts, which has been removed: this is now
the only implementation. Exercises are stored server-side *with* answers;
`public_exercise()` strips them before anything is sent to the browser.
"""

from __future__ import annotations

import difflib
import random
import re
import unicodedata
from dataclasses import dataclass

# --------------------------------------------------------------------------
# Content shape the generator works on (plain dicts built from the DB)
# --------------------------------------------------------------------------
# vocab:     {"target", "english", "emoji"}
# sentences: {"target", "english", "altEnglish": [...], "altTarget": [...]}

PLANS: dict[str, list[str]] = {
    "intro": ["select", "assist", "select", "match", "translate", "select", "fill", "translate", "assist"],
    "lesson": ["select", "translate", "assist", "listen", "translate", "fill", "match", "type", "translate"],
    "story": ["translate", "fill", "assist", "translate", "listen", "fill", "type", "translate"],
    "listen": ["listen", "select", "listen", "translate", "listen", "match", "listen", "fill"],
    "trophy": ["select", "translate", "listen", "fill", "match", "type", "translate", "assist", "listen", "translate"],
    "practice": ["translate", "select", "listen", "fill", "match", "type", "assist", "translate"],
    "pronunciation": ["speak", "listen", "speak", "assist", "speak", "listen", "speak"],
    # Timed: quick-to-answer kinds only (no audio, no microphone).
    "challenge": ["select", "assist", "translate", "fill", "select", "match", "translate", "assist", "fill", "translate"],
}

# Modes that get one speaking exercise when the learner's browser supports it.
SPEAK_MODES = {"listen", "story", "trophy", "practice"}

PUNCT = re.compile(r"[.,!?¿¡;:\"“”«»()]")


# --------------------------------------------------------------------------
# Text helpers (identical rules to the old TypeScript version)
# --------------------------------------------------------------------------


def normalize(text: str) -> str:
    text = text.lower().replace("’", "'").replace("‘", "'")
    text = PUNCT.sub(" ", text)
    return re.sub(r"\s+", " ", text).strip()


def strip_accents(text: str) -> str:
    decomposed = unicodedata.normalize("NFD", text)
    return "".join(c for c in decomposed if unicodedata.category(c) != "Mn").replace("ß", "ss")


def tokenize(sentence: str) -> list[str]:
    return [t for t in re.split(r"\s+", PUNCT.sub(" ", sentence)) if t]


def levenshtein(a: str, b: str) -> int:
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


# --------------------------------------------------------------------------
# Generation
# --------------------------------------------------------------------------


def _dedupe(vocab: list[dict]) -> list[dict]:
    seen: set[str] = set()
    out = []
    for v in vocab:
        if v["english"] not in seen:
            seen.add(v["english"])
            out.append(v)
    return out


def _sample(items: list, n: int, rng: random.Random) -> list:
    return rng.sample(items, min(n, len(items)))


def generate_lesson(
    *,
    vocab: list[dict],
    sentences: list[dict],
    mode: str,
    level: int,
    seed: str,
    listening: bool,
    speaking: bool,
) -> list[dict]:
    rng = random.Random(seed)
    plan_key = "intro" if mode == "lesson" and level == 0 else mode
    plan = list(PLANS.get(plan_key, PLANS["lesson"]))
    if speaking and mode in SPEAK_MODES:
        plan[-1] = "speak"
    if not listening:
        # Same behavior as before: listening exercises become translations.
        plan = ["translate" if k == "listen" else k for k in plan]

    sentence_queue = rng.sample(sentences, len(sentences))
    vocab_queue = rng.sample(vocab, len(vocab))
    counters = {"s": 0, "v": 0}

    def next_sentence() -> dict:
        s = sentence_queue[counters["s"] % len(sentence_queue)]
        counters["s"] += 1
        return s

    def next_vocab() -> dict:
        v = vocab_queue[counters["v"] % len(vocab_queue)]
        counters["v"] += 1
        return v

    out: list[dict] = []
    for i, kind in enumerate(plan):
        ex_id = f"e{i + 1}"
        if kind == "select":
            out.append(_build_select(ex_id, next_vocab(), vocab, rng))
        elif kind == "assist":
            out.append(_build_assist(ex_id, next_vocab(), vocab, rng))
        elif kind == "match":
            pairs = _sample(_dedupe(vocab), 5, rng)
            out.append({"kind": "match", "id": ex_id, "pairs": [{"target": v["target"], "english": v["english"]} for v in pairs]})
        elif kind == "translate":
            lang = "english" if rng.random() < 0.6 else "target"
            out.append(_build_translate(ex_id, next_sentence(), sentences, lang, rng))
        elif kind == "listen":
            out.append(_build_listen(ex_id, next_sentence(), sentences, rng))
        elif kind == "fill":
            out.append(_build_fill(ex_id, next_sentence(), vocab, rng))
        elif kind == "type":
            s = next_sentence()
            out.append({"kind": "type", "id": ex_id, "source": s["english"], "answers": [s["target"], *s.get("altTarget", [])]})
        elif kind == "speak":
            s = next_sentence()
            out.append({"kind": "speak", "id": ex_id, "text": s["target"], "translation": s["english"]})
    return out


def _build_select(ex_id: str, answer: dict, pool: list[dict], rng: random.Random) -> dict:
    distractors = _sample([v for v in _dedupe(pool) if v["english"] != answer["english"]], 2, rng)
    options = rng.sample([answer, *distractors], len(distractors) + 1)
    return {
        "kind": "select",
        "id": ex_id,
        "prompt": answer["english"],
        "options": [{"label": o["target"], "emoji": o["emoji"]} for o in options],
        "answer": options.index(answer),
    }


def _build_assist(ex_id: str, answer: dict, pool: list[dict], rng: random.Random) -> dict:
    distractors = [v["english"] for v in _sample([v for v in _dedupe(pool) if v["english"] != answer["english"]], 2, rng)]
    options = rng.sample([answer["english"], *distractors], len(distractors) + 1)
    return {"kind": "assist", "id": ex_id, "prompt": answer["target"], "options": options, "answer": options.index(answer["english"])}


def _distractor_tokens(answer_tokens: list[str], others: list[str], count: int, rng: random.Random) -> list[str]:
    lower = {t.lower() for t in answer_tokens}
    pool = sorted({t.lower() for o in others for t in tokenize(o)} - lower)
    return _sample(pool, count, rng)


def _build_translate(ex_id: str, s: dict, all_s: list[dict], answer_lang: str, rng: random.Random) -> dict:
    answer = s["english"] if answer_lang == "english" else s["target"]
    tokens = tokenize(answer)
    others = [(o["english"] if answer_lang == "english" else o["target"]) for o in all_s if o is not s]
    extra = _distractor_tokens(tokens, others, min(4, max(2, 7 - len(tokens))), rng)
    bank = rng.sample([*tokens, *extra], len(tokens) + len(extra))
    alts = s.get("altEnglish", []) if answer_lang == "english" else s.get("altTarget", [])
    return {
        "kind": "translate",
        "id": ex_id,
        "source": s["target"] if answer_lang == "english" else s["english"],
        "answerLang": answer_lang,
        "bank": bank,
        "answers": [answer, *alts],
    }


def _build_listen(ex_id: str, s: dict, all_s: list[dict], rng: random.Random) -> dict:
    tokens = tokenize(s["target"])
    extra = _distractor_tokens(tokens, [o["target"] for o in all_s if o is not s], 3, rng)
    bank = rng.sample([*tokens, *extra], len(tokens) + len(extra))
    return {"kind": "listen", "id": ex_id, "audio": s["target"], "bank": bank, "answers": [s["target"], *s.get("altTarget", [])]}


def _clean(word: str) -> str:
    return re.sub(r"[.,!?¿¡;:]", "", word)


def _build_fill(ex_id: str, s: dict, vocab: list[dict], rng: random.Random) -> dict:
    words = s["target"].split(" ")
    vocab_set = {v["target"].lower() for v in vocab}
    idx = next((i for i, w in enumerate(words) if _clean(w).lower() in vocab_set), -1)
    if idx < 0:
        idx = max(range(len(words)), key=lambda i: len(_clean(words[i])))
    word = words[idx]
    core = _clean(word)
    start = word.index(core)
    prefix, suffix = word[:start], word[start + len(core):]
    candidates = sorted({v["target"] for v in vocab if v["target"].lower() != core.lower() and " " not in v["target"]})
    options = rng.sample([core, *_sample(candidates, 2, rng)], min(3, len(candidates) + 1))
    return {
        "kind": "fill",
        "id": ex_id,
        "before": " ".join([*words[:idx], prefix]).rstrip(),
        "after": " ".join([suffix, *words[idx + 1:]]).lstrip(),
        "options": options,
        "answer": core,
        "translation": s["english"],
    }


# --------------------------------------------------------------------------
# Public (answer-free) view
# --------------------------------------------------------------------------

_SECRET_FIELDS = {"answer", "answers"}


def public_exercise(ex: dict) -> dict:
    return {k: v for k, v in ex.items() if k not in _SECRET_FIELDS}


# --------------------------------------------------------------------------
# Checking
# --------------------------------------------------------------------------


@dataclass
class CheckResult:
    correct: bool
    solution: str
    note: str | None = None
    # Wrong answers on speech exercises never cost hearts: browser speech
    # recognition is only an approximate practice aid.
    penalize: bool = True
    transcript: str | None = None
    score: int | None = None


class InvalidAnswer(ValueError):
    pass


def check_answer(ex: dict, answer) -> CheckResult:
    kind = ex["kind"]
    if kind in ("select", "assist"):
        if not isinstance(answer, int) or isinstance(answer, bool):
            raise InvalidAnswer("Expected an option index")
        if not 0 <= answer < len(ex["options"]):
            raise InvalidAnswer("Option index out of range")
        label = ex["options"][ex["answer"]]
        return CheckResult(answer == ex["answer"], label["label"] if kind == "select" else label)

    if kind == "fill":
        if not isinstance(answer, str):
            raise InvalidAnswer("Expected a word")
        solution = re.sub(r"\s+([.,!?])", r"\1", f"{ex['before']} {ex['answer']} {ex['after']}").strip()
        return CheckResult(answer.lower() == ex["answer"].lower(), solution)

    if kind in ("translate", "listen"):
        if not isinstance(answer, list) or not all(isinstance(t, str) for t in answer):
            raise InvalidAnswer("Expected a list of words")
        given = normalize(" ".join(answer))
        return CheckResult(any(normalize(a) == given for a in ex["answers"]), ex["answers"][0])

    if kind == "type":
        if not isinstance(answer, str):
            raise InvalidAnswer("Expected text")
        return _check_typed(answer, ex["answers"])

    if kind == "match":
        # Only accept completion when every pair was actually matched.
        if not isinstance(answer, list):
            raise InvalidAnswer("Expected the list of matched pairs")
        try:
            given = {(p["target"], p["english"]) for p in answer}
        except (TypeError, KeyError) as exc:
            raise InvalidAnswer("Malformed pair") from exc
        expected = {(p["target"], p["english"]) for p in ex["pairs"]}
        return CheckResult(given == expected, "")

    if kind == "speak":
        if not isinstance(answer, str):
            raise InvalidAnswer("Expected the recognized transcript")
        return check_speech(answer, ex["text"])

    raise InvalidAnswer(f"Unknown exercise kind {kind}")


def _check_typed(text: str, answers: list[str]) -> CheckResult:
    given = normalize(text)
    solution = answers[0]
    if not given:
        return CheckResult(False, solution)
    for a in answers:
        if normalize(a) == given:
            return CheckResult(True, solution)
    for a in answers:
        if strip_accents(normalize(a)) == strip_accents(given):
            return CheckResult(True, a, "Pay attention to the accents.")
    for a in answers:
        n, g = strip_accents(normalize(a)), strip_accents(given)
        tolerance = 2 if len(n) > 12 else 1 if len(n) > 4 else 0
        if levenshtein(n, g) <= tolerance:
            return CheckResult(True, a, "You have a typo.")
    return CheckResult(False, solution)


SPEECH_PASS = 0.75
WORD_MATCH = 0.7


def _close(a: str, b: str) -> bool:
    return difflib.SequenceMatcher(a=a, b=b).ratio() >= WORD_MATCH


def check_speech(transcript: str, expected: str) -> CheckResult:
    """Compare recognized speech with the expected sentence.

    Character-level similarity of the whole sentence (accent, case and
    punctuation-insensitive), so one slightly misheard vowel ("Brut" for
    "Brot") doesn't fail a short sentence. Approximate by design: speech
    recognition is a practice aid, not a pronunciation assessment.
    """
    said = strip_accents(normalize(transcript))
    want = strip_accents(normalize(expected))
    if not said:
        return CheckResult(False, expected, "We didn't catch anything. Try again closer to the microphone.", False, transcript, 0)
    said_words = said.split()
    n = len(want.split())
    # People repeat themselves or add filler ("um, ich will Brot"): score the
    # best-matching stretch of the transcript, not the whole thing.
    windows = {said} | {
        " ".join(said_words[i : i + size])
        for size in (n - 1, n, n + 1)
        if size > 0
        for i in range(max(1, len(said_words) - size + 1))
    }
    ratio = max(difflib.SequenceMatcher(a=want, b=w).ratio() for w in windows)
    score = round(ratio * 100)
    unclear = [w for w in want.split() if not any(_close(w, s) for s in said_words)]
    if ratio >= SPEECH_PASS:
        note = None if ratio == 1 else f"Close enough! Watch: {', '.join(unclear)}" if unclear else "Close enough!"
        return CheckResult(True, expected, note, False, transcript, score)
    note = f"Missing or unclear: {', '.join(unclear)}" if unclear else "Try saying the whole sentence clearly."
    return CheckResult(False, expected, note, False, transcript, score)


def prompt_of(ex: dict) -> str:
    kind = ex["kind"]
    if kind in ("select", "assist"):
        return ex["prompt"]
    if kind in ("translate", "type"):
        return ex["source"]
    if kind == "listen":
        return f"Listening: {ex['audio']}"
    if kind == "fill":
        return ex["translation"]
    if kind == "speak":
        return f"Speaking: {ex['text']}"
    return "Matching pairs"
