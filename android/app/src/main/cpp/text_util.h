// Small text helpers of the model engine: whole UTF-8 characters only, stop words, and
// UTF-8 <-> UTF-16 for Java. Pure C++17 with no llama.cpp, so the host test checks them directly.
#pragma once

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <string>
#include <vector>

namespace indi {

// How many bytes a UTF-8 character has, read from its first byte (0: not a first byte).
inline int utf8_len(unsigned char c) {
    if (c < 0x80) return 1;
    if ((c & 0xE0) == 0xC0) return 2;
    if ((c & 0xF0) == 0xE0) return 3;
    if ((c & 0xF8) == 0xF0) return 4;
    return 0;
}

// The end of s[from, to) without a character cut in half at its end: a model hands out
// pieces of text that may end in the middle of a character (the rest comes with the next
// piece). Bytes that can never become a character are left in (they are cleaned later).
inline size_t utf8_whole_end(const std::string & s, size_t from, size_t to) {
    // look back at most 3 bytes for the first byte of the last character
    size_t i = to;
    int back = 0;
    while (i > from && back < 4) {
        --i;
        ++back;
        const unsigned char c = (unsigned char) s[i];
        if ((c & 0xC0) != 0x80) {          // a first byte (or a plain ASCII one)
            const int need = utf8_len(c);
            if (need > back) return i;      // its character is not complete yet: hold it back
            return to;
        }
    }
    return to;                              // only continuation bytes: nothing to wait for
}

// How many bytes at the end of `text` (but not before `from`) could be the start of one of
// the stop words: those are held back until the next piece shows whether a stop word follows.
inline size_t stop_hold_back(const std::string & text, size_t from, const std::vector<std::string> & stops) {
    size_t hold = 0;
    const size_t avail = text.size() - from;
    for (const auto & st : stops) {
        if (st.empty()) continue;
        const size_t max_k = std::min(st.size() - 1, avail);
        for (size_t k = max_k; k > hold; --k) {
            if (text.compare(text.size() - k, k, st, 0, k) == 0) { hold = k; break; }
        }
    }
    return hold;
}

// Where the first stop word starts at or after `from`, or npos.
inline size_t find_stop(const std::string & text, size_t from, const std::vector<std::string> & stops) {
    size_t best = std::string::npos;
    for (const auto & st : stops) {
        if (st.empty()) continue;
        const size_t p = text.find(st, from);
        if (p < best) best = p;
    }
    return best;
}

// UTF-8 -> UTF-16. Broken bytes become U+FFFD. (Java's NewStringUTF can't take characters
// outside the first plane, such as emoji, so the engine hands Java UTF-16.)
inline std::u16string utf8_to_utf16(const std::string & s) {
    std::u16string out;
    out.reserve(s.size());
    size_t i = 0;
    const size_t n = s.size();
    while (i < n) {
        const unsigned char c = (unsigned char) s[i];
        const int len = utf8_len(c);
        uint32_t cp = 0xFFFD;
        int used = 1;
        if (len == 1) {
            cp = c;
        } else if (len > 1 && i + len <= n) {
            uint32_t v = c & (0xFF >> (len + 1));
            bool ok = true;
            for (int k = 1; k < len; ++k) {
                const unsigned char cc = (unsigned char) s[i + k];
                if ((cc & 0xC0) != 0x80) { ok = false; break; }
                v = (v << 6) | (cc & 0x3F);
            }
            static const uint32_t min_for_len[5] = { 0, 0, 0x80, 0x800, 0x10000 };
            if (ok && v >= min_for_len[len] && v <= 0x10FFFF && !(v >= 0xD800 && v <= 0xDFFF)) {
                cp = v;
                used = len;
            }
        }
        i += used;
        if (cp >= 0x10000) {
            cp -= 0x10000;
            out.push_back((char16_t) (0xD800 + (cp >> 10)));
            out.push_back((char16_t) (0xDC00 + (cp & 0x3FF)));
        } else {
            out.push_back((char16_t) cp);
        }
    }
    return out;
}

// UTF-16 -> UTF-8. A lone surrogate becomes U+FFFD.
inline std::string utf16_to_utf8(const char16_t * s, size_t n) {
    std::string out;
    out.reserve(n + n / 2);
    for (size_t i = 0; i < n; ++i) {
        uint32_t cp = s[i];
        if (cp >= 0xD800 && cp <= 0xDBFF && i + 1 < n && s[i + 1] >= 0xDC00 && s[i + 1] <= 0xDFFF) {
            cp = 0x10000 + ((cp - 0xD800) << 10) + (s[i + 1] - 0xDC00);
            ++i;
        } else if (cp >= 0xD800 && cp <= 0xDFFF) {
            cp = 0xFFFD;
        }
        if (cp < 0x80) {
            out.push_back((char) cp);
        } else if (cp < 0x800) {
            out.push_back((char) (0xC0 | (cp >> 6)));
            out.push_back((char) (0x80 | (cp & 0x3F)));
        } else if (cp < 0x10000) {
            out.push_back((char) (0xE0 | (cp >> 12)));
            out.push_back((char) (0x80 | ((cp >> 6) & 0x3F)));
            out.push_back((char) (0x80 | (cp & 0x3F)));
        } else {
            out.push_back((char) (0xF0 | (cp >> 18)));
            out.push_back((char) (0x80 | ((cp >> 12) & 0x3F)));
            out.push_back((char) (0x80 | ((cp >> 6) & 0x3F)));
            out.push_back((char) (0x80 | (cp & 0x3F)));
        }
    }
    return out;
}

}  // namespace indi
