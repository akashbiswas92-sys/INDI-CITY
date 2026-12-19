/* =========================================================================
   🗣 Hinglish → Devanagari, for the voice only.
   A Hindi voice (Supertonic's "hi", or the phone's Hindi voice) sounds like
   a person from Mumbai only when it reads Devanagari: romanized Hindi read
   as English sounds foreign. The bigger AIs write a Devanagari copy
   themselves (06k-brain.js voiceOf); for the phone's small models, and for
   the scripted lines, this spells the same line in Devanagari, word for
   word: common Hindi words and the English words people mix in come from
   the lists below, anything else (names, other words) by sound.
   It only ever re-spells the line it is given, so the voice says exactly
   what the speech bubble shows (and the child-safety checks have read).
     LVS.Hinglish.deva(text) → the line in Devanagari, or "" when it is
                               plain English (the English voice reads it)
   ========================================================================= */
LVS.Hinglish = (function () {
  "use strict";
  // Hindi words as people type them
  var HI = {
    hai: "है", hain: "हैं", ho: "हो", hoon: "हूँ", hun: "हूँ", hu: "हूँ", tha: "था", thi: "थी", thhe: "थे",
    kya: "क्या", kyu: "क्यों", kyun: "क्यों", kyon: "क्यों", kyunki: "क्योंकि", kyuki: "क्योंकि", kaise: "कैसे", kaisa: "कैसा", kaisi: "कैसी",
    kab: "कब", kahan: "कहाँ", kahaan: "कहाँ", kaun: "कौन", kitna: "कितना", kitne: "कितने", kitni: "कितनी", kuch: "कुछ", kuchh: "कुछ",
    nahi: "नहीं", nahin: "नहीं", nhi: "नहीं", haan: "हाँ", han: "हाँ", ji: "जी", accha: "अच्छा", acha: "अच्छा", achha: "अच्छा", achchha: "अच्छा",
    theek: "ठीक", thik: "ठीक", bahut: "बहुत", bohot: "बहुत", bohat: "बहुत", bhai: "भाई", bhaiya: "भैया", bhaiyya: "भैया", didi: "दीदी",
    behen: "बहन", yaar: "यार", yar: "यार", arre: "अरे", arey: "अरे", oye: "ओए", chalo: "चलो", chal: "चल", chaloge: "चलोगे", chalega: "चलेगा",
    aaj: "आज", kal: "कल", raat: "रात", din: "दिन", subah: "सुबह", shaam: "शाम", abhi: "अभी", phir: "फिर", fir: "फिर", aur: "और", ya: "या",
    lekin: "लेकिन", par: "पर", magar: "मगर", toh: "तो", bhi: "भी", sab: "सब", sabko: "सबको", sabhi: "सभी", mera: "मेरा", meri: "मेरी", mere: "मेरे",
    tera: "तेरा", teri: "तेरी", tere: "तेरे", tumhara: "तुम्हारा", tumhari: "तुम्हारी", tumhare: "तुम्हारे", aapka: "आपका", aapki: "आपकी", aapke: "आपके",
    hamara: "हमारा", hamari: "हमारी", main: "मैं", mai: "मैं", mein: "में", tum: "तुम", tu: "तू", aap: "आप", hum: "हम", woh: "वो", wo: "वो", voh: "वो",
    yeh: "ये", ye: "ये", yah: "यह", isko: "इसको", usko: "उसको", mujhe: "मुझे", mujhko: "मुझको", tujhe: "तुझे", tumhe: "तुम्हें", tumhein: "तुम्हें",
    aapko: "आपको", humein: "हमें", hume: "हमें", unko: "उनको", unke: "उनके", uska: "उसका", uski: "उसकी", uske: "उसके", iska: "इसका", iski: "इसकी",
    ka: "का", ki: "की", ke: "के", ko: "को", se: "से", pe: "पे", tak: "तक", wala: "वाला", wali: "वाली", wale: "वाले",
    raha: "रहा", rahi: "रही", rahe: "रहे", gaya: "गया", gayi: "गई", gaye: "गए", kar: "कर", karo: "करो", karna: "करना", karte: "करते", karta: "करता",
    karti: "करती", kiya: "किया", diya: "दिया", liya: "लिया", lo: "लो", de: "दे", dena: "देना", le: "ले", lena: "लेना", jao: "जाओ", jaa: "जा", ja: "जा",
    jana: "जाना", jaana: "जाना", aao: "आओ", aa: "आ", aana: "आना", aaya: "आया", aayi: "आई", aaye: "आए", baat: "बात", baatein: "बातें", log: "लोग",
    logon: "लोगों", ghar: "घर", paisa: "पैसा", paise: "पैसे", kaam: "काम", khana: "खाना", pani: "पानी", paani: "पानी", chai: "चाय", dost: "दोस्त",
    pyaar: "प्यार", pyar: "प्यार", dil: "दिल", zindagi: "ज़िंदगी", jaldi: "जल्दी", dheere: "धीरे", bas: "बस", sirf: "सिर्फ़", bilkul: "बिलकुल",
    zaroor: "ज़रूर", jaroor: "ज़रूर", shayad: "शायद", sach: "सच", sahi: "सही", galat: "ग़लत", bura: "बुरा", badiya: "बढ़िया", badhiya: "बढ़िया",
    mast: "मस्त", ekdum: "एकदम", matlab: "मतलब", samjha: "समझा", samjhe: "समझे", samjhi: "समझी", pata: "पता", dekho: "देखो", dekh: "देख",
    suno: "सुनो", sun: "सुन", bolo: "बोलो", bol: "बोल", bata: "बता", batao: "बताओ", haal: "हाल", khabar: "ख़बर", naam: "नाम", beta: "बेटा",
    beti: "बेटी", maa: "माँ", papa: "पापा", mummy: "मम्मी", ammi: "अम्मी", abbu: "अब्बू", chacha: "चाचा", aunty: "आंटी", namaste: "नमस्ते",
    namaskar: "नमस्कार", dhanyavaad: "धन्यवाद", dhanyavad: "धन्यवाद", shukriya: "शुक्रिया", maaf: "माफ़", wah: "वाह", waah: "वाह", haye: "हाय",
    uff: "उफ़", chup: "चुप", ruko: "रुको", ruk: "रुक", idhar: "इधर", udhar: "उधर", yahan: "यहाँ", yahaan: "यहाँ", wahan: "वहाँ", wahaan: "वहाँ",
    andar: "अंदर", bahar: "बाहर", upar: "ऊपर", neeche: "नीचे", niche: "नीचे", saath: "साथ", sath: "साथ", liye: "लिए", agar: "अगर", jab: "जब",
    tab: "तब", waise: "वैसे", aise: "ऐसे", aisa: "ऐसा", waisa: "वैसा", koi: "कोई", kisi: "किसी", kaafi: "काफ़ी", kafi: "काफ़ी", thoda: "थोड़ा",
    thodi: "थोड़ी", thode: "थोड़े", zyada: "ज़्यादा", jyada: "ज़्यादा", kam: "कम", bada: "बड़ा", badi: "बड़ी", bade: "बड़े", chhota: "छोटा",
    chota: "छोटा", choti: "छोटी", naya: "नया", nayi: "नई", purana: "पुराना", hoga: "होगा", hogi: "होगी", honge: "होंगे", hua: "हुआ", hui: "हुई",
    hue: "हुए", sakta: "सकता", sakti: "सकती", sakte: "सकते", chahiye: "चाहिए", chahta: "चाहता", chahti: "चाहती", lagta: "लगता", lagti: "लगती",
    laga: "लगा", lagi: "लगी", mil: "मिल", mila: "मिला", mili: "मिली", milte: "मिलते", milenge: "मिलेंगे", ek: "एक", teen: "तीन", paanch: "पाँच",
    das: "दस", sau: "सौ", hazaar: "हज़ार", hazar: "हज़ार", rupaye: "रुपये", rupay: "रुपये", rupees: "रुपये", gaadi: "गाड़ी", gadi: "गाड़ी",
    sadak: "सड़क", dukaan: "दुकान", dukan: "दुकान", bazaar: "बाज़ार", bazar: "बाज़ार", mandir: "मंदिर", samundar: "समुंदर", samandar: "समंदर",
    kinara: "किनारा", baarish: "बारिश", barish: "बारिश", garmi: "गर्मी", thand: "ठंड", bhook: "भूख", bhookh: "भूख", neend: "नींद", khush: "ख़ुश",
    pareshan: "परेशान", dar: "डर", gussa: "ग़ुस्सा", mazaa: "मज़ा", maza: "मज़ा", mazak: "मज़ाक", mazaak: "मज़ाक", chalta: "चलता", hota: "होता",
    hoti: "होती", hote: "होते", jaata: "जाता", jata: "जाता", jaate: "जाते", jate: "जाते", aata: "आता", aati: "आती", aate: "आते", kahin: "कहीं",
    kabhi: "कभी", hamesha: "हमेशा", bhagwan: "भगवान", yaaron: "यारों", re: "रे", kaha: "कहा", kehna: "कहना", bola: "बोला", boli: "बोली",
    socho: "सोचो", soch: "सोच", chahe: "चाहे", hamesa: "हमेशा", bhaisaab: "भाईसाब", bhaisahab: "भाईसाहब", saab: "साब", sahab: "साहब",
    chalein: "चलें", chale: "चले", aaiye: "आइए", baithiye: "बैठिए", baitho: "बैठो", lijiye: "लीजिए", dijiye: "दीजिए", boliye: "बोलिए",
    batana: "बताना", jaayega: "जाएगा", jayega: "जाएगा", karenge: "करेंगे", karega: "करेगा", karegi: "करेगी", dekhenge: "देखेंगे", pakka: "पक्का",
    mumbai: "मुंबई", bambai: "बंबई", ghanta: "घंटा", jhakaas: "झकास", bindaas: "बिंदास", achhe: "अच्छे", acche: "अच्छे", achhi: "अच्छी", acchi: "अच्छी"
  };
  // a word both languages use: Hindi when most of the line is Hindi
  var BOTH = { do: ["दो", "डू"], to: ["तो", "टू"], me: ["में", "मी"], hi: ["ही", "हाय"], are: ["अरे", "आर"], the: ["थे", "द"], na: ["ना", "ना"], ha: ["हा", "हा"] };
  // English words as an Indian says them
  var EN = {
    hello: "हेलो", hey: "हे", bye: "बाय", okay: "ओके", ok: "ओके", yes: "यस", no: "नो", sorry: "सॉरी", please: "प्लीज़", thanks: "थैंक्स",
    thank: "थैंक", you: "यू", i: "आई", a: "अ", an: "ऐन", is: "इज़", am: "ऐम", was: "वॉज़", of: "ऑफ़", in: "इन", on: "ऑन", at: "ऐट",
    for: "फ़ॉर", and: "ऐंड", or: "ऑर", but: "बट", so: "सो", not: "नॉट", it: "इट", this: "दिस", that: "दैट", what: "व्हाट", why: "व्हाय",
    how: "हाउ", where: "व्हेयर", when: "व्हेन", who: "हू", my: "माय", your: "योर", we: "वी", they: "दे", he: "ही", she: "शी", good: "गुड",
    bad: "बैड", nice: "नाइस", great: "ग्रेट", very: "वेरी", really: "रियली", just: "जस्ट", now: "नाउ", today: "टुडे", tonight: "टुनाइट",
    time: "टाइम", day: "डे", night: "नाइट", morning: "मॉर्निंग", evening: "ईवनिंग", friend: "फ़्रेंड", friends: "फ़्रेंड्स", boss: "बॉस",
    sir: "सर", madam: "मैडम", uncle: "अंकल", police: "पुलिस", station: "स्टेशन", scene: "सीन", plan: "प्लान", party: "पार्टी",
    market: "मार्केट", beach: "बीच", office: "ऑफ़िस", phone: "फ़ोन", mobile: "मोबाइल", auto: "ऑटो", bus: "बस", train: "ट्रेन", taxi: "टैक्सी",
    car: "कार", road: "रोड", shop: "शॉप", hotel: "होटल", college: "कॉलेज", school: "स्कूल", money: "मनी", business: "बिज़नेस",
    problem: "प्रॉब्लम", tension: "टेंशन", family: "फ़ैमिली", love: "लव", like: "लाइक", want: "वॉन्ट", know: "नो", go: "गो", come: "कम",
    let: "लेट", lets: "लेट्स", see: "सी", look: "लुक", tell: "टेल", say: "से", talk: "टॉक", think: "थिंक", need: "नीड", help: "हेल्प",
    work: "वर्क", home: "होम", house: "हाउस", sea: "सी", link: "लिंक", city: "सिटी", new: "न्यू", old: "ओल्ड", big: "बिग", small: "स्मॉल",
    happy: "हैप्पी", sad: "सैड", cool: "कूल", super: "सुपर", fine: "फ़ाइन", sure: "श्योर", done: "डन", actually: "ऐक्चुअली",
    basically: "बेसिकली", seriously: "सीरियसली", exactly: "एग्ज़ैक्टली", means: "मीन्स", food: "फ़ूड", tea: "टी", coffee: "कॉफ़ी",
    movie: "मूवी", film: "फ़िल्म", match: "मैच", cricket: "क्रिकेट", game: "गेम", weather: "वेदर", rain: "रेन", hot: "हॉट", cold: "कोल्ड",
    same: "सेम", wait: "वेट", stop: "स्टॉप", listen: "लिसन", there: "देयर", here: "हियर", one: "वन", two: "टू", all: "ऑल", some: "सम",
    much: "मच", more: "मोर", can: "कैन", will: "विल", dont: "डोंट", cant: "कांट", im: "आयम", its: "इट्स", whats: "व्हाट्स", hows: "हाउज़",
    thats: "दैट्स", ill: "आयल", youre: "यू आर", chill: "चिल", fun: "फ़न", life: "लाइफ़", buddy: "बडी", bro: "ब्रो", dude: "ड्यूड",
    welcome: "वेलकम", traffic: "ट्रैफ़िक", signal: "सिग्नल", ticket: "टिकट", rickshaw: "रिक्शा", metro: "मेट्रो",
    building: "बिल्डिंग", society: "सोसाइटी", flat: "फ़्लैट", room: "रूम", class: "क्लास", exam: "एग्ज़ाम", job: "जॉब", salary: "सैलरी",
    doctor: "डॉक्टर", hospital: "हॉस्पिटल", bank: "बैंक", photo: "फ़ोटो", dress: "ड्रेस", shirt: "शर्ट", style: "स्टाइल", fashion: "फ़ैशन",
    dance: "डांस", song: "सॉन्ग", music: "म्यूज़िक", birthday: "बर्थडे", weekend: "वीकेंड", sunday: "संडे", monday: "मंडे", late: "लेट",
    early: "अर्ली", minute: "मिनट", minutes: "मिनट", hour: "आवर", right: "राइट", wrong: "रॉन्ग", maybe: "मेबी",
    something: "समथिंग", nothing: "नथिंग", everything: "एवरीथिंग", everyone: "एवरीवन", people: "पीपल", man: "मैन", woman: "वुमन",
    boy: "बॉय", girl: "गर्ल", kids: "किड्स", baby: "बेबी", sweet: "स्वीट", sweets: "स्वीट्स", cute: "क्यूट", crazy: "क्रेज़ी",
    full: "फ़ुल", total: "टोटल", free: "फ़्री", busy: "बिज़ी", ready: "रेडी", careful: "केयरफ़ुल", safe: "सेफ़", fight: "फ़ाइट",
    with: "विद", about: "अबाउट", from: "फ़्रॉम", if: "इफ़", then: "देन", also: "ऑलसो", still: "स्टिल", again: "अगेन", back: "बैक",
    out: "आउट", up: "अप", down: "डाउन", off: "ऑफ़", get: "गेट", got: "गॉट", give: "गिव", take: "टेक", make: "मेक", made: "मेड",
    did: "डिड", does: "डज़", have: "हैव", has: "हैज़", had: "हैड", be: "बी", been: "बीन", would: "वुड", should: "शुड", could: "कुड",
    us: "अस", them: "देम", him: "हिम", her: "हर", our: "आवर", their: "देयर"
  };
  var CONS = { chh: "छ", ch: "च", kh: "ख", gh: "घ", jh: "झ", th: "थ", dh: "ध", ph: "फ", bh: "भ", sh: "श", zh: "झ", ck: "क",
    b: "ब", d: "द", f: "फ़", g: "ग", h: "ह", j: "ज", k: "क", l: "ल", m: "म", n: "न", p: "प", q: "क", r: "र", s: "स", t: "त", v: "व",
    w: "व", y: "य", z: "ज़" };
  var VOW = { aa: ["आ", "ा"], ai: ["ऐ", "ै"], au: ["औ", "ौ"], ou: ["औ", "ौ"], ee: ["ई", "ी"], ii: ["ई", "ी"], oo: ["ऊ", "ू"], uu: ["ऊ", "ू"],
    a: ["अ", ""], i: ["इ", "ि"], u: ["उ", "ु"], e: ["ए", "े"], o: ["ओ", "ो"] };
  var HAL = "्";
  // a word that isn't in the lists, by sound (Hindi spelling rules: a final a, i, u is long)
  function bySound(w) {
    var out = "", pend = "", i = 0, n = w.length, m, k;
    function cons(dev) { if (pend) out += pend + HAL; pend = dev; }
    while (i < n) {
      var rest = w.slice(i);
      if (w[i] === "y" && pend && (i === n - 1 || !/[aeiou]/.test(w[i + 1]))) { out += pend + "ी"; pend = ""; i++; continue; }   // happy, Monty
      if (w[i] === "x") { cons("क"); cons("स"); i++; continue; }
      m = null;
      for (k = 3; k >= 1 && !m; k--) if (CONS[rest.slice(0, k)]) m = rest.slice(0, k);
      if (m) { cons(CONS[m]); i += m.length; continue; }
      if (w[i] === "c") { cons(/^c[eiy]/.test(rest) ? "स" : "क"); i++; continue; }   // (ch, chh, ck are in CONS)
      m = null;
      for (k = 2; k >= 1 && !m; k--) if (VOW[rest.slice(0, k)]) m = rest.slice(0, k);
      if (m) {
        var end = i + m.length >= n, key = m;
        if (key === "a" && pend && (end || /[aeiou]/.test(w[i + 1] || ""))) key = "aa";   // kya, khaoge
        else if (end && key === "i") key = "ii"; else if (end && key === "u") key = "uu";
        out += pend ? pend + VOW[key][1] : VOW[key][0]; pend = ""; i += m.length; continue;
      }
      i++;
    }
    return out + (pend || "");
  }
  function key(w) { return w.toLowerCase().replace(/['’]/g, ""); }
  // how much of the line is Hindi: [Hindi words, all words]
  function share(text) {
    var ws = String(text || "").match(/[A-Za-z'’]+/g) || [], h = 0;
    ws.forEach(function (w) { if (HI[key(w)]) h++; });
    return [h, ws.length];
  }
  function deva(text) {
    text = String(text || "");
    var s = share(text), h = s[0], n = s[1];
    if (!n || !h || (h < 2 && h / n < 0.25)) return "";                      // plain English (a "yaar" in a long line too): the English voice
    var hindi = h / n >= 0.5;
    return text.replace(/[A-Za-z'’]+/g, function (w) {
      var k = key(w);
      if (HI[k]) return HI[k];
      if (BOTH[k]) return BOTH[k][hindi ? 0 : 1];
      if (EN[k]) return EN[k];
      return bySound(k);
    });
  }
  return { deva: deva, share: share, _bySound: bySound };
})();
