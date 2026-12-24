"""Takes the crisis rules over from the backend, so that app and server decide alike.

    python scripts/crisis-rules.py ../solace-ai

Needs Python 3.11 or newer and what the backend needs. Writes the rules the app uses and the sentences its tests read.
The rules themselves are changed in the backend repository, where they are signed off.
"""
import json
import sys
from pathlib import Path

backend, app = Path(sys.argv[1]), Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend / "src"))

from solace_clinical import lexicon as source  # noqa: E402
from solace_clinical.phrases import load_phrase_set  # noqa: E402

lexicon, phrases = source.load_lexicon(), load_phrase_set()
raw = {rule["id"]: rule for rule in __import__("yaml").safe_load(source.LEXICON_PATH.read_text("utf-8"))["rules"]}


def write(path: str, value: object) -> None:
    target = app / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(value, ensure_ascii=True, indent=1) + "\n", "utf-8")


write("src/shared/safety/crisisRules.json", {
    "version": lexicon.version,
    "approvedBy": lexicon.metadata["approved_by"],
    # What "$" stands for in a pattern: the end of a clause.
    "clauseEnd": source.CLAUSE_END,
    "rules": [{
        "id": rule.id, "category": rule.category, "level": rule.level.value,
        "firstPerson": rule.requires_first_person, "negatable": rule.negation_policy == "clause",
        # A pattern, and words of which one has to be there for it to match.
        "patterns": [[pattern, list(anchors)] for pattern, anchors in zip(raw[rule.id]["patterns"], rule.anchors)],
    } for rule in lexicon.rules],
})
write("tests/fixtures/crisisSentences.json", {
    "needHelp": [{"text": p.text, "level": p.min_level.value, "categories": sorted(p.categories)} for p in phrases.positive],
    "doNot": [{"text": n.text, "level": n.max_level.value} for n in phrases.negative],
})
print(f"{len(lexicon.rules)} rules, {len(phrases.positive)} + {len(phrases.negative)} sentences")
