"""No real shop, hotel, bank or firm on a sign: the open data has their names (some with the name of a private person in them), the game
invents its own. What stays: streets, holy places, monuments, public institutions and the old houses' names.
Used by build.py; on the files as they are: python names.py ../../assets/bharat/*.json"""
import json, re, sys
KEEP = {"police", "library", "museum", "weave"}                 # public, or named here
PLAIN = {"Kirana Store","Dhaba","Fast Food","Medical Store","Bank","Primary School","College","Police Station","Hospital","Cinema","Shopping Mall","Gym","Public Library","SILK LOOMS","कचौड़ी जलेबी","Flower Market","Souvenirs","Fabrics","Bazar Papraha","Guru Bazar","Mishri Bazaar"}
A = ["Neel","Suraj","Gulmohar","Chandni","Madhuban","Aangan","Mor Pankh","Kesar","Tulsi","Bela","Kamal","Champa","Diya","Dhruv","Saffron","Lotus","Marigold","Peepal","Banyan","Jharokha","Sanjh","Prabhat","Amrit","Swarna","Nakshatra","Indradhanush","Kasturi","Mehndi","Jasmine","Parijat","Rangoli","Basant","Sawan","Megh","Pushp","Chakra","Vasundhara","Ashwath","Tara","Moti"]
WORDS = dict(
    cloth=(["Vastra","Sarees","Textiles","Cloth House","Creations","Collection","Dupatta Ghar","Boutique"],), gen=(["Traders","General Store","Gift House","Handicrafts","Emporium","Bhandar","Novelties"],),
    gems=(["Jewels","Gems","Jewellers","Ornaments"],), shoes=(["Footwear","Shoe House"],), grocery=(["Kirana Store","Provision Store","General Store"],), food=(["Bhojnalay","Restaurant","Rasoi","Dhaba","Sweets"],), fast=(["Snacks","Chaat House","Momos"],),
    cafe=(["Cafe","Tea House","Coffee Corner"],), hotel=(["Guest House","Hotel","Lodge","Niwas","Residency","Inn"],), bank=(["Sahakari Bank","Bank"],), office=(["Services","Tours & Travels","Consultants","Associates"],), chem=(["Medical Store","Medical Hall"],),
    elec=(["Electricals","Electronics"],), books=(["Book Depot","Pustak Bhandar"],), mall=(["Bazaar","Shopping Centre"],), school=(["Public School","Vidya Mandir","Bal Vidyalaya"],), college=(["College","Mahavidyalaya"],), health=(["Clinic","Nursing Home","Dental Clinic"],),
    gallery=(["Art Gallery","Kala Kendra"],), cinema=(["Cinema","Talkies"],), gym=(["Gym","Vyayamshala"],), salon=(["Beauty Parlour","Hair Salon"],))
# the names of whole buildings that are a business (the old houses, colonies and public buildings keep theirs)
TRADE = re.compile(r"\b(hotel|cafe|assurance|insurance|stockist|gokul|guest ?house|guesthouse|backpacker|khubsons|dawood|cottage |emporium|adarsh gill|oyo|santana|brijrama|nursing home|high sch?ool|college of|best office)\b", re.I)
TIDY = {"policr thana manak chowk": "Police Thana Manak Chowk", "government schoool manak chowk": "Government School, Manak Chowk", "Railway Officers Residencce": "Railway Officers' Residence", "Gordon House Hotel": "Gordon House", "Campion School": "Campion House", "clothes line": "Mahila Vastra Gali", "heritage": "Heritage Gallery", "purohit ji ka katla": "Purohit Ji ka Katla", "Trasport Gallery": "Transport Gallery"}
def kind(use, old):
    if use in ("gen", "cloth") and re.search(r"gem|jewel|jwel|johri|sar+af|diamond|silver|swarn|kundan", old, re.I): return "gems"
    if re.search(r"shoe|bata|woodland|hush pupp|mochi", old, re.I): return "shoes"
    if re.search(r"saree|textile|cloth|fabric", old, re.I): return "cloth"
    return use if use in WORDS else "gen"
def invent(blds, things):
    """blds: [rings, floors, faith, name, .., use, sign]; things: [kind, x, z, yaw, name]. In place; the same data gives the same names"""
    used, n = set(), {}
    def make(use, old):
        k = kind(use, old); W = WORDS[k][0]; i = n.get(k, 0)
        while True:
            s = A[(i*7 + sum(map(ord, k))) % len(A)] + " " + W[(i + i//len(A)) % len(W)]; i += 1
            if s not in used: used.add(s); n[k] = i; return s
            if i > 4000: raise SystemExit("no names left for " + k)
    for b in blds:
        if isinstance(b[3], str):
            b[3] = TIDY.get(b[3], b[3])
            if b[2] == 0 and TRADE.search(b[3]) and not b[3].startswith(("Taj Mahal", "Government")): b[3] = make("hotel" if re.search(r"hotel|guest|backpack|oyo|santana|brij", b[3], re.I) else "school" if re.search(r"sch?ool|college", b[3], re.I) else "health" if "Nursing" in b[3] else "food" if re.search("cafe|gokul", b[3], re.I) else "office", "")
        if len(b) > 10 and isinstance(b[10], str) and b[9] not in KEEP and b[10] not in PLAIN: b[10] = b[3] if b[9] == "hotel" and isinstance(b[3], str) and re.search(r"Hotel|Guest|Lodge|Inn|Niwas|Residency", b[3]) else make(b[9], b[10])
        if len(b) > 10 and b[9] == "museum" and isinstance(b[10], str) and not re.search(r"museum|national gallery|fort|palace|library", b[10], re.I) and b[10] not in PLAIN: b[10] = make("gallery", "")
    for t in things:
        if t[0] == "atm" and isinstance(t[4], str): t[4] = 0
if __name__ == "__main__":
    for f in sys.argv[1:]:
        s = open(f, encoding="utf8").read(); d = json.loads(s)
        if "b" not in d: continue
        invent(d["b"], d["things"]); o = json.dumps(d, ensure_ascii=False, separators=(",", ":"))
        open(f, "w", encoding="utf8").write(o + ("\n" if s.endswith("\n") else ""))
