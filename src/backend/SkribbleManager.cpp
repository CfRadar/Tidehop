#include "backend/SkribbleManager.hpp"
#include "backend/WorldRoomManager.hpp"
#include "novacpp/html.hpp"

#include <algorithm>
#include <array>
#include <cctype>
#include <chrono>
#include <condition_variable>
#include <mutex>
#include <random>
#include <sstream>
#include <unordered_map>
#include <vector>

namespace imagica {

namespace {

int64_t skNowMs() {
    return std::chrono::duration_cast<std::chrono::milliseconds>(
        std::chrono::steady_clock::now().time_since_epoch()
    ).count();
}

const std::vector<std::string>& wordBank() {
    static const std::vector<std::string> kWords = {
        "campfire", "lighthouse", "pineapple", "submarine", "rainbow", "guitar",
        "penguin", "umbrella", "volcano", "cactus", "telescope", "pirate",
        "butterfly", "pancake", "snowman", "rocket", "mermaid", "hammock",
        "backpack", "castle", "dolphin", "lantern", "mushroom", "compass",
        "coconut", "sailboat", "bonfire", "starfish", "waterfall", "treehouse",
        "firefly", "treasure", "island", "surfing", "anchor", "seashell",
        "octopus", "flamingo", "avocado", "cupcake", "bicycle", "balloon",
        "windmill", "sunflower", "jellyfish", "whale", "turtle", "parrot",
        "igloo", "igloo", "pyramid", "bridge", "fountain", "statue",
        "wizard", "dragon", "crown", "sword", "shield", "potion",
        "camera", "headphones", "skateboard", "sneakers", "sunglasses", "coffee",
        "pizza", "burger", "donut", "icecream", "sushi", "noodles",
        "cherry", "strawberry", "watermelon", "banana", "lemon", "grapes",
        "cat", "puppy", "fox", "owl", "panda", "koala",
        "rabbit", "frog", "bee", "snail", "ladybug", "crab",
        "cloud", "moon", "comet", "planet", "tornado", "lightning",
        "mountain", "forest", "desert", "beach", "river", "pond",
        "piano", "drum", "violin", "trumpet", "book", "paint",
        "clock", "key", "diamond", "heart", "feather", "kite"
    };
    return kWords;
}

std::mt19937& skRng() {
    thread_local std::mt19937 gen{std::random_device{}()};
    return gen;
}

std::string toLowerTrim(const std::string& s) {
    size_t a = 0, b = s.size();
    while (a < b && std::isspace(static_cast<unsigned char>(s[a]))) ++a;
    while (b > a && std::isspace(static_cast<unsigned char>(s[b - 1]))) --b;
    std::string out;
    out.reserve(b - a);
    for (size_t i = a; i < b; ++i) {
        out.push_back(static_cast<char>(std::tolower(static_cast<unsigned char>(s[i]))));
    }
    return out;
}

int levenshtein(const std::string& a, const std::string& b) {
    const size_t n = a.size(), m = b.size();
    std::vector<int> prev(m + 1), cur(m + 1);
    for (size_t j = 0; j <= m; ++j) prev[j] = static_cast<int>(j);
    for (size_t i = 1; i <= n; ++i) {
        cur[0] = static_cast<int>(i);
        for (size_t j = 1; j <= m; ++j) {
            int cost = (a[i - 1] == b[j - 1]) ? 0 : 1;
            cur[j] = std::min({ prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost });
        }
        std::swap(prev, cur);
    }
    return prev[m];
}

struct SkPlayer {
    int64_t userId = 0;
    std::string displayName;
    int score = 0;
    bool guessed = false;
    bool hasDrawnThisRound = false;
};

struct SkChatMsg {
    std::string sender;
    std::string text;
    std::string kind; // "chat", "correct", "sys"
};

struct SkRoom {
    uint64_t version = 1;
    std::string phase = "waiting"; // "waiting", "choosing", "drawing", "reveal", "finished"
    int round = 1;
    int maxRounds = 3;
    int drawerIdx = 0;
    int64_t winnerUserId = 0;
    std::string secretWord;
    std::vector<std::string> wordChoices;
    std::vector<int> revealedIndices;
    int64_t phaseEndMs = 0;
    std::vector<SkPlayer> players;
    std::vector<std::string> strokes; // Raw compact JSON stroke/fill commands
    std::vector<SkChatMsg> chat;
};

std::mutex g_skMutex;
std::condition_variable g_skCv;
std::unordered_map<std::string, SkRoom> g_skRooms;
std::unordered_map<int64_t, std::string> g_userSkRoom;

void bumpSkLocked(SkRoom& r) {
    r.version++;
    g_skCv.notify_all();
}

void addChatLocked(SkRoom& r, const std::string& sender, const std::string& text, const std::string& kind) {
    r.chat.push_back({sender, text, kind});
    if (r.chat.size() > 14) r.chat.erase(r.chat.begin());
}

int findSkPlayer(const SkRoom& r, int64_t uid) {
    for (size_t i = 0; i < r.players.size(); ++i) {
        if (r.players[i].userId == uid) return static_cast<int>(i);
    }
    return -1;
}

std::vector<std::string> pick3Words() {
    const auto& wb = wordBank();
    std::uniform_int_distribution<size_t> dist(0, wb.size() - 1);
    std::vector<std::string> out;
    for (int tries = 0; tries < 40 && out.size() < 3; ++tries) {
        const std::string& w = wb[dist(skRng())];
        if (std::find(out.begin(), out.end(), w) == out.end()) out.push_back(w);
    }
    while (out.size() < 3) out.push_back("island");
    return out;
}

void beginChoosingTurnLocked(SkRoom& r) {
    if (r.players.size() < 2) {
        r.phase = "waiting";
        r.strokes.clear();
        r.secretWord.clear();
        return;
    }
    if (r.drawerIdx < 0 || r.drawerIdx >= static_cast<int>(r.players.size())) r.drawerIdx = 0;
    for (auto& pl : r.players) pl.guessed = false;
    r.strokes.clear();
    r.revealedIndices.clear();
    r.secretWord.clear();
    r.wordChoices = pick3Words();
    r.phase = "choosing";
    r.phaseEndMs = skNowMs() + 12000;
    addChatLocked(r, "", r.players[r.drawerIdx].displayName + " is choosing a word...", "sys");
}

void beginDrawingLocked(SkRoom& r, const std::string& word) {
    r.secretWord = word;
    r.wordChoices.clear();
    r.revealedIndices.clear();
    r.strokes.clear();
    r.phase = "drawing";
    r.phaseEndMs = skNowMs() + 75000; // Calm 75s per drawing turn
}

void beginRevealLocked(SkRoom& r, const std::string& reason) {
    r.phase = "reveal";
    r.phaseEndMs = skNowMs() + 4500;
    addChatLocked(r, "", reason + " The word was: " + r.secretWord, "sys");
}

void advanceAfterRevealLocked(SkRoom& r) {
    if (r.players.size() < 2) {
        r.phase = "waiting";
        return;
    }
    r.players[r.drawerIdx].hasDrawnThisRound = true;
    int nextDrawer = -1;
    for (size_t i = 0; i < r.players.size(); ++i) {
        int idx = (r.drawerIdx + 1 + static_cast<int>(i)) % static_cast<int>(r.players.size());
        if (!r.players[idx].hasDrawnThisRound) { nextDrawer = idx; break; }
    }
    if (nextDrawer >= 0) {
        r.drawerIdx = nextDrawer;
        beginChoosingTurnLocked(r);
    } else if (r.round < r.maxRounds) {
        r.round++;
        for (auto& pl : r.players) pl.hasDrawnThisRound = false;
        r.drawerIdx = 0;
        addChatLocked(r, "", "Round " + std::to_string(r.round) + " of " + std::to_string(r.maxRounds) + "!", "sys");
        beginChoosingTurnLocked(r);
    } else {
        r.phase = "finished";
        r.phaseEndMs = 0;
        // Award 3-minute Temporary Champion Crown to the highest-scoring player!
        int bestIdx = 0;
        for (size_t i = 1; i < r.players.size(); ++i) {
            if (r.players[i].score > r.players[bestIdx].score) bestIdx = static_cast<int>(i);
        }
        if (!r.players.empty()) {
            r.winnerUserId = r.players[bestIdx].userId;
            WorldRoomManager::grantTempCrown(r.winnerUserId, 180000);
            addChatLocked(r, "", "👑 " + r.players[bestIdx].displayName + " wins & wears the Champion Crown!", "correct");
        } else {
            addChatLocked(r, "", "Match complete! Check the leaderboard!", "sys");
        }
    }
}

void tickRoomLocked(SkRoom& r) {
    if (r.phase == "waiting" || r.phase == "finished") return;
    int64_t now = skNowMs();

    if (r.phase == "choosing" && now >= r.phaseEndMs) {
        std::string w = r.wordChoices.empty() ? "campfire" : r.wordChoices[0];
        beginDrawingLocked(r, w);
        bumpSkLocked(r);
        return;
    }

    if (r.phase == "drawing") {
        int64_t remMs = r.phaseEndMs - now;
        if (remMs <= 0) {
            beginRevealLocked(r, "Time's up!");
            bumpSkLocked(r);
            return;
        }
        // Progressive gentle hints: 1 letter at 45s left, 2nd letter at 22s left
        int wantHints = (remMs <= 22000) ? 2 : ((remMs <= 45000) ? 1 : 0);
        int maxHints = std::max(0, static_cast<int>(r.secretWord.size()) / 3);
        wantHints = std::min(wantHints, maxHints);
        if (static_cast<int>(r.revealedIndices.size()) < wantHints) {
            std::vector<int> hidden;
            for (size_t i = 0; i < r.secretWord.size(); ++i) {
                if (r.secretWord[i] == ' ') continue;
                if (std::find(r.revealedIndices.begin(), r.revealedIndices.end(), static_cast<int>(i)) == r.revealedIndices.end()) {
                    hidden.push_back(static_cast<int>(i));
                }
            }
            if (!hidden.empty()) {
                std::uniform_int_distribution<size_t> d(0, hidden.size() - 1);
                r.revealedIndices.push_back(hidden[d(skRng())]);
                bumpSkLocked(r);
            }
        }
        return;
    }

    if (r.phase == "reveal" && now >= r.phaseEndMs) {
        advanceAfterRevealLocked(r);
        bumpSkLocked(r);
    }
}

std::string buildHintMask(const SkRoom& r) {
    std::string out;
    for (size_t i = 0; i < r.secretWord.size(); ++i) {
        if (i > 0) out.push_back(' ');
        if (r.secretWord[i] == ' ') {
            out += "  ";
        } else if (std::find(r.revealedIndices.begin(), r.revealedIndices.end(), static_cast<int>(i)) != r.revealedIndices.end()) {
            out.push_back(static_cast<char>(std::toupper(static_cast<unsigned char>(r.secretWord[i]))));
        } else {
            out.push_back('_');
        }
    }
    return out;
}

void removeUserFromSkLocked(int64_t userId) {
    auto it = g_userSkRoom.find(userId);
    if (it == g_userSkRoom.end()) return;
    std::string rid = it->second;
    g_userSkRoom.erase(it);
    auto rit = g_skRooms.find(rid);
    if (rit == g_skRooms.end()) return;
    auto& r = rit->second;
    int idx = findSkPlayer(r, userId);
    if (idx < 0) return;

    bool wasDrawer = (idx == r.drawerIdx && (r.phase == "choosing" || r.phase == "drawing"));
    r.players.erase(r.players.begin() + idx);
    if (r.players.size() < 2) {
        r.phase = "waiting";
        r.strokes.clear();
        r.secretWord.clear();
        r.drawerIdx = 0;
    } else if (wasDrawer) {
        if (r.drawerIdx >= static_cast<int>(r.players.size())) r.drawerIdx = 0;
        beginChoosingTurnLocked(r);
    } else if (idx < r.drawerIdx) {
        r.drawerIdx--;
    }
    bumpSkLocked(r);
}

} // namespace

SkribbleResult SkribbleManager::join(const std::string& roomId, int64_t userId, const std::string& displayName) {
    SkribbleResult res;
    if (roomId.empty()) { res.error = "Not in a server."; return res; }
    std::lock_guard<std::mutex> lock(g_skMutex);
    auto& r = g_skRooms[roomId];
    if (findSkPlayer(r, userId) >= 0) { res.ok = true; return res; }
    if (static_cast<int>(r.players.size()) >= MAX_PLAYERS) {
        res.error = "Skribble is full (10/10 players).";
        return res;
    }
    removeUserFromSkLocked(userId);
    auto& target = g_skRooms[roomId];
    target.players.push_back({userId, displayName, 0, false, false});
    g_userSkRoom[userId] = roomId;
    addChatLocked(target, "", displayName + " joined Skribble!", "sys");
    bumpSkLocked(target);
    res.ok = true;
    return res;
}

void SkribbleManager::leave(const std::string&, int64_t userId) {
    std::lock_guard<std::mutex> lock(g_skMutex);
    removeUserFromSkLocked(userId);
}

void SkribbleManager::leaveAllForUser(int64_t userId) {
    std::lock_guard<std::mutex> lock(g_skMutex);
    removeUserFromSkLocked(userId);
}

SkribbleResult SkribbleManager::start(const std::string& roomId, int64_t userId) {
    SkribbleResult res;
    std::lock_guard<std::mutex> lock(g_skMutex);
    auto& r = g_skRooms[roomId];
    if (r.players.size() < 2) { res.error = "Need at least 2 players to start Skribble."; return res; }
    if (findSkPlayer(r, userId) < 0) { res.error = "Join Skribble first."; return res; }
    r.round = 1;
    r.drawerIdx = 0;
    r.chat.clear();
    for (auto& pl : r.players) { pl.score = 0; pl.guessed = false; pl.hasDrawnThisRound = false; }
    addChatLocked(r, "", "Skribble started! 3 calming rounds.", "sys");
    beginChoosingTurnLocked(r);
    bumpSkLocked(r);
    res.ok = true;
    return res;
}

SkribbleResult SkribbleManager::pickWord(const std::string& roomId, int64_t userId, int choiceIdx) {
    SkribbleResult res;
    std::lock_guard<std::mutex> lock(g_skMutex);
    auto& r = g_skRooms[roomId];
    if (r.phase != "choosing") { res.error = "Not choosing a word."; return res; }
    int idx = findSkPlayer(r, userId);
    if (idx != r.drawerIdx) { res.error = "Only the drawer picks the word."; return res; }
    if (choiceIdx < 0 || choiceIdx >= static_cast<int>(r.wordChoices.size())) choiceIdx = 0;
    beginDrawingLocked(r, r.wordChoices[choiceIdx]);
    bumpSkLocked(r);
    res.ok = true;
    return res;
}

SkribbleResult SkribbleManager::pushStroke(const std::string& roomId, int64_t userId, const std::string& rawStrokeJson) {
    SkribbleResult res;
    std::lock_guard<std::mutex> lock(g_skMutex);
    auto& r = g_skRooms[roomId];
    if (r.phase != "drawing") { res.error = "Not in drawing phase."; return res; }
    if (findSkPlayer(r, userId) != r.drawerIdx) { res.error = "Only the current drawer can draw."; return res; }
    if (rawStrokeJson.size() > 8192) { res.error = "Stroke too large."; return res; }
    if (r.strokes.size() < 450) {
        r.strokes.push_back(rawStrokeJson);
        bumpSkLocked(r);
    }
    res.ok = true;
    return res;
}

SkribbleResult SkribbleManager::undoStroke(const std::string& roomId, int64_t userId) {
    SkribbleResult res;
    std::lock_guard<std::mutex> lock(g_skMutex);
    auto& r = g_skRooms[roomId];
    if (r.phase != "drawing" || findSkPlayer(r, userId) != r.drawerIdx) { res.error = "Not drawing."; return res; }
    if (!r.strokes.empty()) {
        r.strokes.pop_back();
        bumpSkLocked(r);
    }
    res.ok = true;
    return res;
}

SkribbleResult SkribbleManager::clearBoard(const std::string& roomId, int64_t userId) {
    SkribbleResult res;
    std::lock_guard<std::mutex> lock(g_skMutex);
    auto& r = g_skRooms[roomId];
    if (r.phase != "drawing" || findSkPlayer(r, userId) != r.drawerIdx) { res.error = "Not drawing."; return res; }
    r.strokes.clear();
    bumpSkLocked(r);
    res.ok = true;
    return res;
}

SkribbleResult SkribbleManager::submitGuess(const std::string& roomId, int64_t userId, const std::string& displayName, const std::string& text) {
    SkribbleResult res;
    std::string clean = toLowerTrim(text);
    if (clean.empty()) { res.ok = true; return res; }

    std::lock_guard<std::mutex> lock(g_skMutex);
    auto& r = g_skRooms[roomId];
    tickRoomLocked(r);

    int idx = findSkPlayer(r, userId);
    if (r.phase == "drawing" && idx >= 0 && idx != r.drawerIdx && !r.players[idx].guessed) {
        std::string target = toLowerTrim(r.secretWord);
        if (clean == target) {
            r.players[idx].guessed = true;
            int64_t remMs = std::max<int64_t>(0, r.phaseEndMs - skNowMs());
            int pts = 150 + static_cast<int>((remMs / 75000.0) * 300.0);
            r.players[idx].score += pts;
            if (r.drawerIdx >= 0 && r.drawerIdx < static_cast<int>(r.players.size())) {
                r.players[r.drawerIdx].score += 65;
            }
            addChatLocked(r, "", displayName + " guessed the word! (+" + std::to_string(pts) + ")", "correct");
            res.ok = true;
            res.correctGuess = true;

            bool allGuessed = true;
            for (size_t i = 0; i < r.players.size(); ++i) {
                if (static_cast<int>(i) != r.drawerIdx && !r.players[i].guessed) { allGuessed = false; break; }
            }
            if (allGuessed) beginRevealLocked(r, "Everyone guessed it!");
            bumpSkLocked(r);
            return res;
        }
        if (target.size() >= 4 && levenshtein(clean, target) <= 2) {
            res.ok = true;
            res.closeGuess = true;
            return res;
        }
    }

    // Normal chat message (prevent drawer or already-guessed players from leaking the word!)
    if (r.phase == "drawing" && !r.secretWord.empty() && clean.find(toLowerTrim(r.secretWord)) != std::string::npos) {
        res.ok = true;
        return res;
    }
    addChatLocked(r, displayName, text.substr(0, 80), "chat");
    bumpSkLocked(r);
    res.ok = true;
    return res;
}

std::string SkribbleManager::serializeState(const std::string& roomId, int64_t viewerUserId, uint64_t& outVersion) {
    std::lock_guard<std::mutex> lock(g_skMutex);
    auto& r = g_skRooms[roomId];
    tickRoomLocked(r);
    outVersion = r.version;

    int myIdx = findSkPlayer(r, viewerUserId);
    bool isDrawer = (myIdx >= 0 && myIdx == r.drawerIdx);
    int64_t timeLeftSec = (r.phaseEndMs > 0) ? std::max<int64_t>(0, (r.phaseEndMs - skNowMs() + 999) / 1000) : 0;

    std::ostringstream oss;
    oss << "{\"ok\":true,"
        << "\"version\":" << r.version << ","
        << "\"phase\":\"" << r.phase << "\","
        << "\"round\":" << r.round << ","
        << "\"maxRounds\":" << r.maxRounds << ","
        << "\"drawerIdx\":" << r.drawerIdx << ","
        << "\"myIdx\":" << myIdx << ","
        << "\"joined\":" << (myIdx >= 0 ? "true" : "false") << ","
        << "\"isDrawer\":" << (isDrawer ? "true" : "false") << ","
        << "\"winnerId\":" << r.winnerUserId << ","
        << "\"timeLeft\":" << timeLeftSec << ",";

    if (r.phase == "drawing") {
        oss << "\"wordHint\":\"" << np::escapeJsonString(isDrawer ? r.secretWord : buildHintMask(r)) << "\",";
    } else if (r.phase == "reveal") {
        oss << "\"wordHint\":\"" << np::escapeJsonString(r.secretWord) << "\",";
    } else {
        oss << "\"wordHint\":\"\",";
    }

    oss << "\"choices\":[";
    if (r.phase == "choosing" && isDrawer) {
        for (size_t i = 0; i < r.wordChoices.size(); ++i) {
            if (i) oss << ",";
            oss << "\"" << np::escapeJsonString(r.wordChoices[i]) << "\"";
        }
    }
    oss << "],\"players\":[";
    for (size_t i = 0; i < r.players.size(); ++i) {
        if (i) oss << ",";
        const auto& pl = r.players[i];
        oss << "{\"id\":" << pl.userId
            << ",\"name\":\"" << np::escapeJsonString(pl.displayName) << "\""
            << ",\"score\":" << pl.score
            << ",\"guessed\":" << (pl.guessed ? "true" : "false")
            << ",\"drawing\":" << (static_cast<int>(i) == r.drawerIdx && (r.phase == "drawing" || r.phase == "choosing") ? "true" : "false")
            << "}";
    }
    oss << "],\"strokes\":[";
    for (size_t i = 0; i < r.strokes.size(); ++i) {
        if (i) oss << ",";
        oss << r.strokes[i];
    }
    oss << "],\"chat\":[";
    for (size_t i = 0; i < r.chat.size(); ++i) {
        if (i) oss << ",";
        const auto& cm = r.chat[i];
        oss << "{\"s\":\"" << np::escapeJsonString(cm.sender)
            << "\",\"t\":\"" << np::escapeJsonString(cm.text)
            << "\",\"k\":\"" << cm.kind << "\"}";
    }
    oss << "]}";
    return oss.str();
}

bool SkribbleManager::waitForChange(const std::string& roomId, uint64_t lastVersion, int maxWaitMs) {
    std::unique_lock<std::mutex> lock(g_skMutex);
    return g_skCv.wait_for(lock, std::chrono::milliseconds(maxWaitMs), [&]() {
        auto it = g_skRooms.find(roomId);
        if (it == g_skRooms.end()) return false;
        return it->second.version != lastVersion;
    });
}

} // namespace imagica
