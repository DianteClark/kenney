"""Build Word Crate levels from SCOWL lists (wordlist-english): common words are puzzle answers,
less common ones are accepted as bonus words. Offensive words are filtered out."""
import json, re, random
from collections import Counter
P = "/tmp/wl/x/package/"
def load(sizes):
    out = set()
    for loc in ("english", "american"):
        for s in sizes:
            for w in json.load(open(f"{P}{loc}-words-{s}.json")):
                if re.fullmatch(r"[a-z]{3,7}", w): out.add(w)
    return out
BLOCK = set("""anal anus arse arses ass asses bastard bitch bitches bitchy bonk boob boobs bugger butt butts clit cock cocks crap crappy cum cunt cunts damn damned dick dicks dildo dyke fag fags faggot fart farts feces fuck fucks fucked fucker fucking gay gays gook hell homo horny jizz kike kinky lesbo lust lusty nazi nazis negro nigga nigger nude nudes nudity orgy orgasm pee penis piss pissed poop porn porno prick pube pubes pussy queer rape raped raper rapes rapist sex sexy sexes shit shits shitty slut sluts smut spic suck sucks semen tit tits titty turd twat urine vagina wank wanker whore whores wop""".split())
common = load([10, 20, 35]) - BLOCK      # puzzle answers
valid = load([10, 20, 35, 40, 50]) - BLOCK  # accepted as bonus
basepool = load([10]) - BLOCK            # the long word everyone should know
def fits(word, letters):
    c = Counter(letters); return all(c[ch] >= n for ch, n in Counter(word).items())
random.seed(7)
levels = []
for L, lo, hi, want in [(4, 4, 9, 18), (5, 5, 13, 30), (6, 8, 18, 50), (7, 10, 22, 52)]:
    bases = sorted(w for w in basepool if len(w) == L and len(set(w)) >= L - 1 and not w.endswith('s'))
    random.shuffle(bases)
    picked = []
    for b in bases:
        ans = sorted((w for w in common if fits(w, b)), key=lambda w: (len(w), w))
        if not (lo <= len(ans) <= hi): continue
        if any(len(set(ans) & set(p["answers"])) > len(ans) * 0.5 for p in picked): continue  # keep levels distinct
        bonus = sorted(w for w in valid if fits(w, b) and w not in ans)
        picked.append({"letters": b, "answers": ans, "bonus": bonus})
        if len(picked) >= want: break
    picked.sort(key=lambda p: len(p["answers"]))
    levels += picked
    print(L, "letters:", len(picked), "levels; answers", min(len(p["answers"]) for p in picked), "-", max(len(p["answers"]) for p in picked))
json.dump(levels, open("/home/claude/kenney/games/words/levels.json", "w"), separators=(",", ":"))
print("total", len(levels), "levels; sample:", levels[0], levels[60]["letters"], levels[60]["answers"])
