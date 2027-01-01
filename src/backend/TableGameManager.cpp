#include "backend/TableGameManager.hpp"
#include "novacpp/html.hpp"

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <condition_variable>
#include <cstdlib>
#include <iomanip>
#include <map>
#include <mutex>
#include <random>
#include <sstream>
#include <unordered_map>
#include <vector>

namespace imagica {

namespace {

struct CardItem {
    std::string color; // UNO: "R","Y","G","B","W" | Cards: "S","H","D","C"
    std::string value; // UNO: "0".."9","S","R","+2","W","+4" | Cards: "A","2".."10","J","Q","K"
};

struct CarromCoin {
    double x = 0.0; // Board coords: [-1.0, 1.0]
    double y = 0.0;
    double vx = 0.0;
    double vy = 0.0;
    int kind = 0;   // 0 = White (+1), 1 = Black (+1), 2 = Queen (+3)
    bool pocketed = false;
};

struct GamePlayer {
    int64_t userId = 0;
    std::string displayName;
    std::vector<CardItem> hand; // UNO & Cards
    bool saidUno = false;

    // Ludo: 4 tokens, progress: -1 = yard, 0..50 = shared track, 51..56 = home stretch (56 = home!)
    std::array<int, 4> ludoTokens = {-1, -1, -1, -1};

    // Carrom score
    int score = 0;

    // Mafia / Werewolf
    std::string secretRole; // "mafia"/"wolf", "doctor"/"guardian", "detective"/"seer", "villager"
    bool alive = true;
    int64_t nightTarget = 0;
    int64_t voteTarget = 0;
    std::string privateClue; // Detective/Seer result
};

struct GameSession {
    std::string gameId;
    std::string roomId;
    std::string tableId;
    std::string gameType;  // "ttt","c4","checkers","uno","cards","ludo","carrom","mafia","werewolf"
    std::string status;    // "waiting", "playing", "finished"
    int minPlayers = 2;
    int maxPlayers = 2;
    int turnIdx = 0;
    int64_t winnerId = 0;
    bool isDraw = false;
    std::string statusNote;
    std::vector<GamePlayer> players;

    // Tic-Tac-Toe
    std::array<int, 9> tttBoard{};
    std::vector<int> winCells;

    // Connect 4
    std::array<int, 42> c4Board{};
    int c4LastCell = -1;

    // Checkers
    std::array<int, 64> chkBoard{};
    int chkMustFrom = -1;

    // UNO & Cards shared deck/discard
    std::vector<CardItem> deck;
    std::vector<CardItem> discard;
    std::string activeColor = "R"; // UNO color or Cards suit
    int playDir = 1;

    // Ludo
    int ludoDice = 0;
    bool ludoRolled = false;

    // Carrom
    std::vector<CarromCoin> carromCoins;
    int carromShotSeq = 0;
    double carromLastSx = 0.0, carromLastVx = 0.0, carromLastVy = 0.0;

    // Mafia / Werewolf
    std::string sdPhase = "night"; // "night", "day"
    int sdRound = 1;
    std::string sdWinnerTeam;      // "town" or "evil"
};

struct RoomGames {
    uint64_t version = 1;
    std::map<std::string, GameSession> sessions;
};

std::mutex g_gameMutex;
std::condition_variable g_gameCv;
std::unordered_map<std::string, RoomGames> g_roomGames;
std::unordered_map<int64_t, std::pair<std::string, std::string>> g_userActiveGame;
uint64_t g_nextGameSeq = 1;

std::mt19937& rng() {
    thread_local std::mt19937 gen{std::random_device{}()};
    return gen;
}

void bumpRoomLocked(const std::string& roomId) {
    g_roomGames[roomId].version++;
    g_gameCv.notify_all();
}

int findPlayerIdx(const GameSession& s, int64_t uid) {
    for (size_t i = 0; i < s.players.size(); ++i) {
        if (s.players[i].userId == uid) return static_cast<int>(i);
    }
    return -1;
}

bool isValidGameType(const std::string& gt) {
    return gt == "ttt" || gt == "c4" || gt == "checkers" || gt == "uno"
        || gt == "cards" || gt == "ludo" || gt == "carrom" || gt == "mafia" || gt == "werewolf";
}

bool isSocialDeduction(const std::string& gt) {
    return gt == "mafia" || gt == "werewolf";
}

// --- Deck Helpers (UNO & Classic Cards) ---
void buildUnoDeck(std::vector<CardItem>& deck, int numPlayers) {
    deck.clear();
    int numDecks = (numPlayers > 12) ? 3 : ((numPlayers > 6) ? 2 : 1);
    const std::array<std::string, 4> cols = {"R", "Y", "G", "B"};
    for (int d = 0; d < numDecks; ++d) {
        for (const auto& c : cols) {
            deck.push_back({c, "0"});
            for (int n = 1; n <= 9; ++n) {
                std::string v = std::to_string(n);
                deck.push_back({c, v});
                deck.push_back({c, v});
            }
            for (const char* sp : {"S", "R", "+2"}) {
                deck.push_back({c, sp});
                deck.push_back({c, sp});
            }
        }
        for (int w = 0; w < 4; ++w) {
            deck.push_back({"W", "W"});
            deck.push_back({"W", "+4"});
        }
    }
    std::shuffle(deck.begin(), deck.end(), rng());
}

void buildClassicDeck(std::vector<CardItem>& deck, int numPlayers) {
    deck.clear();
    int numDecks = (numPlayers > 5) ? 2 : 1;
    const std::array<std::string, 4> suits = {"S", "H", "D", "C"};
    const std::array<std::string, 13> ranks = {"A","2","3","4","5","6","7","8","9","10","J","Q","K"};
    for (int d = 0; d < numDecks; ++d) {
        for (const auto& su : suits) {
            for (const auto& rk : ranks) {
                deck.push_back({su, rk});
            }
        }
    }
    std::shuffle(deck.begin(), deck.end(), rng());
}

void reshuffleDiscardIfNeeded(GameSession& s) {
    if (!s.deck.empty() || s.discard.size() <= 1) return;
    CardItem top = s.discard.back();
    s.discard.pop_back();
    s.deck.insert(s.deck.end(), s.discard.begin(), s.discard.end());
    s.discard.clear();
    s.discard.push_back(top);
    std::shuffle(s.deck.begin(), s.deck.end(), rng());
}

bool drawCardTo(GameSession& s, int pIdx) {
    reshuffleDiscardIfNeeded(s);
    if (s.deck.empty()) return false;
    s.players[pIdx].hand.push_back(s.deck.back());
    s.deck.pop_back();
    s.players[pIdx].saidUno = false;
    return true;
}

bool canPlayCard(const GameSession& s, const CardItem& card) {
    if (s.gameType == "uno") {
        if (card.color == "W") return true;
        if (card.color == s.activeColor) return true;
        if (!s.discard.empty() && card.value == s.discard.back().value) return true;
        return false;
    }
    // Classic Cards (Crazy 8s): 8 is Wild!
    if (card.value == "8") return true;
    if (card.color == s.activeColor) return true;
    if (!s.discard.empty() && card.value == s.discard.back().value) return true;
    return false;
}

int nextTurnIdx(const GameSession& s, int cur, int steps = 1) {
    int n = static_cast<int>(s.players.size());
    if (n <= 0) return 0;
    int idx = (cur + s.playDir * steps) % n;
    if (idx < 0) idx += n;
    return idx;
}

// --- Checkers Helpers ---
bool chkIsOwner(int piece, int pIdx) {
    if (pIdx == 0) return piece == 1 || piece == 2;
    return piece == 3 || piece == 4;
}
bool chkIsKing(int piece) { return piece == 2 || piece == 4; }

bool chkHasJumpFrom(const GameSession& s, int pIdx, int from) {
    int piece = s.chkBoard[from];
    if (!chkIsOwner(piece, pIdx)) return false;
    int r = from / 8, c = from % 8;
    const int drs[4] = {-1, -1, 1, 1};
    const int dcs[4] = {-1, 1, -1, 1};
    for (int d = 0; d < 4; ++d) {
        if (!chkIsKing(piece)) {
            if (pIdx == 0 && drs[d] > 0) continue;
            if (pIdx == 1 && drs[d] < 0) continue;
        }
        int mr = r + drs[d], mc = c + dcs[d];
        int tr = r + 2 * drs[d], tc = c + 2 * dcs[d];
        if (tr < 0 || tr >= 8 || tc < 0 || tc >= 8) continue;
        int mid = s.chkBoard[mr * 8 + mc];
        int dst = s.chkBoard[tr * 8 + tc];
        if (mid != 0 && !chkIsOwner(mid, pIdx) && dst == 0) return true;
    }
    return false;
}

bool chkPlayerHasAnyMove(const GameSession& s, int pIdx) {
    const int drs[4] = {-1, -1, 1, 1};
    const int dcs[4] = {-1, 1, -1, 1};
    for (int i = 0; i < 64; ++i) {
        int piece = s.chkBoard[i];
        if (!chkIsOwner(piece, pIdx)) continue;
        if (chkHasJumpFrom(s, pIdx, i)) return true;
        int r = i / 8, c = i % 8;
        for (int d = 0; d < 4; ++d) {
            if (!chkIsKing(piece)) {
                if (pIdx == 0 && drs[d] > 0) continue;
                if (pIdx == 1 && drs[d] < 0) continue;
            }
            int tr = r + drs[d], tc = c + dcs[d];
            if (tr >= 0 && tr < 8 && tc >= 0 && tc < 8 && s.chkBoard[tr * 8 + tc] == 0) return true;
        }
    }
    return false;
}

// --- Ludo Helpers ---
int ludoGlobalTrack(int pIdx, int prog) {
    if (prog < 0 || prog > 50) return -1;
    return (pIdx * 13 + prog) % 52;
}

bool ludoIsSafeSquare(int gPos) {
    return gPos == 0 || gPos == 8 || gPos == 13 || gPos == 21
        || gPos == 26 || gPos == 34 || gPos == 39 || gPos == 47;
}

bool ludoCanMoveToken(const GameSession& s, int pIdx, int tIdx, int dice) {
    int prog = s.players[pIdx].ludoTokens[tIdx];
    if (prog == -1) return dice == 6;
    if (prog >= 56) return false;
    return (prog + dice) <= 56;
}

// --- Carrom Helpers (Server-Authoritative 2D Elastic Physics!) ---
void setupCarromRack(std::vector<CarromCoin>& coins) {
    coins.clear();
    // Center Queen
    coins.push_back({0.0, 0.0, 0.0, 0.0, 2, false});
    // Inner ring of 6 (alternating White/Black)
    const double r1 = 0.125;
    for (int i = 0; i < 6; ++i) {
        double ang = i * (3.1415926535 / 3.0);
        coins.push_back({std::cos(ang) * r1, std::sin(ang) * r1, 0.0, 0.0, i % 2, false});
    }
    // Outer ring of 12 (alternating White/Black)
    const double r2 = 0.248;
    for (int i = 0; i < 12; ++i) {
        double ang = i * (3.1415926535 / 6.0);
        coins.push_back({std::cos(ang) * r2, std::sin(ang) * r2, 0.0, 0.0, (i + 1) % 2, false});
    }
}

void simulateCarromShot(GameSession& s, int pIdx, double sx, double vx, double vy) {
    // Clamp striker start & velocity
    sx = std::max(-0.60, std::min(0.60, sx));
    double speed = std::hypot(vx, vy);
    const double maxSpeed = 3.2;
    if (speed > maxSpeed) {
        vx = (vx / speed) * maxSpeed;
        vy = (vy / speed) * maxSpeed;
    }

    // Place striker on player's side (0=bottom, 1=top, 2=left, 3=right)
    CarromCoin striker;
    striker.kind = 9;
    if (pIdx == 0)      { striker.x = sx;    striker.y =  0.72; striker.vx = vx;  striker.vy = vy; }
    else if (pIdx == 1) { striker.x = -sx;   striker.y = -0.72; striker.vx = vx;  striker.vy = vy; }
    else if (pIdx == 2) { striker.x = -0.72; striker.y =  sx;   striker.vx = vx;  striker.vy = vy; }
    else                { striker.x =  0.72; striker.y = -sx;   striker.vx = vx;  striker.vy = vy; }

    s.carromLastSx = sx;
    s.carromLastVx = vx;
    s.carromLastVy = vy;
    s.carromShotSeq++;

    const double coinR = 0.056;
    const double strikerR = 0.072;
    const double wall = 0.94;
    const double pocketPos[4][2] = {{-0.89,-0.89},{0.89,-0.89},{-0.89,0.89},{0.89,0.89}};
    const double pocketR = 0.108;
    const double dt = 0.012;
    const double friction = 0.978;

    int scoredPoints = 0;
    bool strikerFoul = false;

    for (int step = 0; step < 260; ++step) {
        bool anyMoving = false;

        // Integrate striker
        if (!striker.pocketed) {
            striker.x += striker.vx * dt;
            striker.y += striker.vy * dt;
            striker.vx *= friction;
            striker.vy *= friction;
            if (std::hypot(striker.vx, striker.vy) < 0.025) { striker.vx = 0; striker.vy = 0; }
            else anyMoving = true;

            if (striker.x < -wall + strikerR) { striker.x = -wall + strikerR; striker.vx = -striker.vx * 0.82; }
            if (striker.x >  wall - strikerR) { striker.x =  wall - strikerR; striker.vx = -striker.vx * 0.82; }
            if (striker.y < -wall + strikerR) { striker.y = -wall + strikerR; striker.vy = -striker.vy * 0.82; }
            if (striker.y >  wall - strikerR) { striker.y =  wall - strikerR; striker.vy = -striker.vy * 0.82; }

            for (const auto& pk : pocketPos) {
                if (std::hypot(striker.x - pk[0], striker.y - pk[1]) < pocketR) {
                    striker.pocketed = true;
                    strikerFoul = true;
                    break;
                }
            }
        }

        // Integrate coins
        for (auto& c : s.carromCoins) {
            if (c.pocketed) continue;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.vx *= friction;
            c.vy *= friction;
            if (std::hypot(c.vx, c.vy) < 0.02) { c.vx = 0; c.vy = 0; }
            else anyMoving = true;

            if (c.x < -wall + coinR) { c.x = -wall + coinR; c.vx = -c.vx * 0.82; }
            if (c.x >  wall - coinR) { c.x =  wall - coinR; c.vx = -c.vx * 0.82; }
            if (c.y < -wall + coinR) { c.y = -wall + coinR; c.vy = -c.vy * 0.82; }
            if (c.y >  wall - coinR) { c.y =  wall - coinR; c.vy = -c.vy * 0.82; }

            for (const auto& pk : pocketPos) {
                if (std::hypot(c.x - pk[0], c.y - pk[1]) < pocketR) {
                    c.pocketed = true;
                    c.vx = 0; c.vy = 0;
                    scoredPoints += (c.kind == 2) ? 3 : 1;
                    break;
                }
            }
        }

        // Elastic disc-disc collisions (Striker vs Coins + Coin vs Coin)
        auto collide = [](CarromCoin& a, double ra, double ma, CarromCoin& b, double rb, double mb) {
            if (a.pocketed || b.pocketed) return;
            double dx = b.x - a.x, dy = b.y - a.y;
            double dist = std::hypot(dx, dy);
            double minD = ra + rb;
            if (dist <= 0.0001 || dist >= minD) return;
            double nx = dx / dist, ny = dy / dist;
            double overlap = minD - dist;
            double totalM = ma + mb;
            a.x -= nx * overlap * (mb / totalM);
            a.y -= ny * overlap * (mb / totalM);
            b.x += nx * overlap * (ma / totalM);
            b.y += ny * overlap * (ma / totalM);

            double rvx = b.vx - a.vx, rvy = b.vy - a.vy;
            double velAlongNormal = rvx * nx + rvy * ny;
            if (velAlongNormal > 0) return;
            double e = 0.88;
            double j = -(1.0 + e) * velAlongNormal / (1.0 / ma + 1.0 / mb);
            a.vx -= (j / ma) * nx;
            a.vy -= (j / ma) * ny;
            b.vx += (j / mb) * nx;
            b.vy += (j / mb) * ny;
        };

        for (size_t i = 0; i < s.carromCoins.size(); ++i) {
            collide(striker, strikerR, 2.2, s.carromCoins[i], coinR, 1.0);
            for (size_t j = i + 1; j < s.carromCoins.size(); ++j) {
                collide(s.carromCoins[i], coinR, 1.0, s.carromCoins[j], coinR, 1.0);
            }
        }

        if (!anyMoving) break;
    }

    if (strikerFoul) {
        s.players[pIdx].score = std::max(0, s.players[pIdx].score - 1);
        s.statusNote = s.players[pIdx].displayName + " pocketed the striker (-1 foul)!";
        s.turnIdx = nextTurnIdx(s, pIdx, 1);
    } else if (scoredPoints > 0) {
        s.players[pIdx].score += scoredPoints;
        s.statusNote = s.players[pIdx].displayName + " scored +" + std::to_string(scoredPoints) + "! Shoot again!";
    } else {
        s.statusNote = s.players[pIdx].displayName + " missed";
        s.turnIdx = nextTurnIdx(s, pIdx, 1);
    }

    // Check if all coins are pocketed
    bool anyLeft = false;
    for (const auto& c : s.carromCoins) if (!c.pocketed) { anyLeft = true; break; }
    if (!anyLeft) {
        s.status = "finished";
        int bestIdx = 0;
        for (size_t i = 1; i < s.players.size(); ++i) {
            if (s.players[i].score > s.players[bestIdx].score) bestIdx = static_cast<int>(i);
        }
        s.winnerId = s.players[bestIdx].userId;
        s.statusNote = s.players[bestIdx].displayName + " wins Carrom (" + std::to_string(s.players[bestIdx].score) + " pts)!";
    }
}

// --- Mafia & Werewolf Helpers ---
bool checkSocialDeductionWin(GameSession& s) {
    int evilAlive = 0, townAlive = 0;
    for (const auto& pl : s.players) {
        if (!pl.alive) continue;
        if (pl.secretRole == "mafia" || pl.secretRole == "wolf") evilAlive++;
        else townAlive++;
    }
    bool isWolf = (s.gameType == "werewolf");
    if (evilAlive == 0) {
        s.status = "finished";
        s.sdWinnerTeam = "town";
        s.statusNote = isWolf ? "Village wins! All Werewolves eliminated!" : "Town wins! All Mafia caught!";
        return true;
    }
    if (evilAlive >= townAlive) {
        s.status = "finished";
        s.sdWinnerTeam = "evil";
        s.statusNote = isWolf ? "Werewolves win! The village fell!" : "Mafia wins! They control the town!";
        return true;
    }
    return false;
}

void resolveSocialDeductionNight(GameSession& s) {
    bool isWolf = (s.gameType == "werewolf");
    std::map<int64_t, int> evilVotes;
    int64_t savedId = 0;

    for (auto& pl : s.players) {
        if (!pl.alive) continue;
        if ((pl.secretRole == "mafia" || pl.secretRole == "wolf") && pl.nightTarget > 0) {
            evilVotes[pl.nightTarget]++;
        } else if ((pl.secretRole == "doctor" || pl.secretRole == "guardian") && pl.nightTarget > 0) {
            savedId = pl.nightTarget;
        } else if ((pl.secretRole == "detective" || pl.secretRole == "seer") && pl.nightTarget > 0) {
            int tIdx = findPlayerIdx(s, pl.nightTarget);
            if (tIdx >= 0) {
                bool isBad = (s.players[tIdx].secretRole == "mafia" || s.players[tIdx].secretRole == "wolf");
                pl.privateClue = s.players[tIdx].displayName + " is " + (isBad ? (isWolf ? "a WEREWOLF!" : "MAFIA!") : "Innocent");
            }
        }
        pl.nightTarget = 0;
        pl.voteTarget = 0;
    }

    int64_t victimId = 0;
    int bestVotes = 0;
    for (const auto& kv : evilVotes) {
        if (kv.second > bestVotes) { bestVotes = kv.second; victimId = kv.first; }
    }

    if (victimId > 0 && victimId != savedId) {
        int vIdx = findPlayerIdx(s, victimId);
        if (vIdx >= 0) {
            s.players[vIdx].alive = false;
            s.statusNote = "Dawn breaks: " + s.players[vIdx].displayName + (isWolf ? " was hunted in the night!" : " was eliminated by Mafia!");
        }
    } else if (victimId > 0 && victimId == savedId) {
        s.statusNote = isWolf ? "Dawn breaks: The Guardian saved someone from the wolves!" : "Dawn breaks: The Doctor saved the target!";
    } else {
        s.statusNote = "Dawn breaks: Peaceful night — nobody fell.";
    }

    if (!checkSocialDeductionWin(s)) {
        s.sdPhase = "day";
    }
}

void resolveSocialDeductionDay(GameSession& s) {
    std::map<int64_t, int> votes;
    for (auto& pl : s.players) {
        if (pl.alive && pl.voteTarget > 0) votes[pl.voteTarget]++;
        pl.voteTarget = 0;
        pl.nightTarget = 0;
    }

    int64_t topId = 0;
    int topCount = 0;
    bool tied = false;
    for (const auto& kv : votes) {
        if (kv.second > topCount) { topCount = kv.second; topId = kv.first; tied = false; }
        else if (kv.second == topCount && topCount > 0) { tied = true; }
    }

    if (topId > 0 && !tied) {
        int idx = findPlayerIdx(s, topId);
        if (idx >= 0) {
            s.players[idx].alive = false;
            s.statusNote = s.players[idx].displayName + " was voted out (" + s.players[idx].secretRole + ")!";
        }
    } else {
        s.statusNote = "Vote tied — nobody was eliminated. Night falls...";
    }

    if (!checkSocialDeductionWin(s)) {
        s.sdPhase = "night";
        s.sdRound++;
    }
}

void initGameBoard(GameSession& s) {
    s.winnerId = 0;
    s.isDraw = false;
    s.winCells.clear();
    s.turnIdx = 0;
    s.statusNote.clear();
    s.playDir = 1;

    if (s.gameType == "ttt") {
        s.tttBoard.fill(0);
    } else if (s.gameType == "c4") {
        s.c4Board.fill(0);
        s.c4LastCell = -1;
    } else if (s.gameType == "checkers") {
        s.chkBoard.fill(0);
        s.chkMustFrom = -1;
        for (int r = 0; r < 8; ++r) {
            for (int c = 0; c < 8; ++c) {
                if ((r + c) % 2 == 1) {
                    if (r < 3) s.chkBoard[r * 8 + c] = 3;
                    else if (r > 4) s.chkBoard[r * 8 + c] = 1;
                }
            }
        }
    } else if (s.gameType == "uno" || s.gameType == "cards") {
        if (s.gameType == "uno") buildUnoDeck(s.deck, static_cast<int>(s.players.size()));
        else buildClassicDeck(s.deck, static_cast<int>(s.players.size()));
        s.discard.clear();
        for (auto& pl : s.players) { pl.hand.clear(); pl.saidUno = false; }
        int dealCount = (s.gameType == "uno") ? 7 : 5;
        for (int c = 0; c < dealCount; ++c) {
            for (size_t i = 0; i < s.players.size(); ++i) drawCardTo(s, static_cast<int>(i));
        }
        CardItem first = (s.gameType == "uno") ? CardItem{"R", "0"} : CardItem{"S", "7"};
        for (auto it = s.deck.begin(); it != s.deck.end(); ++it) {
            bool isWild = (s.gameType == "uno" && it->color == "W") || (s.gameType == "cards" && it->value == "8");
            if (!isWild) { first = *it; s.deck.erase(it); break; }
        }
        s.discard.push_back(first);
        s.activeColor = first.color;
    } else if (s.gameType == "ludo") {
        for (auto& pl : s.players) pl.ludoTokens = {-1, -1, -1, -1};
        s.ludoDice = 0;
        s.ludoRolled = false;
    } else if (s.gameType == "carrom") {
        for (auto& pl : s.players) pl.score = 0;
        setupCarromRack(s.carromCoins);
        s.carromShotSeq = 0;
    } else if (isSocialDeduction(s.gameType)) {
        bool isWolf = (s.gameType == "werewolf");
        s.sdPhase = "night";
        s.sdRound = 1;
        s.sdWinnerTeam.clear();
        int n = static_cast<int>(s.players.size());
        int evilCount = (n >= 10) ? 3 : ((n >= 6) ? 2 : 1);
        std::vector<std::string> roles;
        for (int i = 0; i < evilCount; ++i) roles.push_back(isWolf ? "wolf" : "mafia");
        if (n >= 4) roles.push_back(isWolf ? "guardian" : "doctor");
        if (n >= 4) roles.push_back(isWolf ? "seer" : "detective");
        while (static_cast<int>(roles.size()) < n) roles.push_back("villager");
        std::shuffle(roles.begin(), roles.end(), rng());
        for (int i = 0; i < n; ++i) {
            s.players[i].secretRole = roles[i];
            s.players[i].alive = true;
            s.players[i].nightTarget = 0;
            s.players[i].voteTarget = 0;
            s.players[i].privateClue.clear();
        }
        s.statusNote = isWolf ? "Night 1 — Werewolves, Seer & Guardian choose targets..." : "Night 1 — Mafia, Detective & Doctor make their move...";
    }
}

void removeUserFromPreviousGameLocked(int64_t userId) {
    auto it = g_userActiveGame.find(userId);
    if (it == g_userActiveGame.end()) return;
    std::string oldRoom = it->second.first;
    std::string oldGame = it->second.second;
    g_userActiveGame.erase(it);

    auto rit = g_roomGames.find(oldRoom);
    if (rit == g_roomGames.end()) return;
    auto git = rit->second.sessions.find(oldGame);
    if (git == rit->second.sessions.end()) return;

    GameSession& s = git->second;
    int idx = findPlayerIdx(s, userId);
    if (idx >= 0) {
        s.players.erase(s.players.begin() + idx);
        if (s.players.empty()) {
            rit->second.sessions.erase(git);
        } else {
            if (s.turnIdx >= static_cast<int>(s.players.size())) s.turnIdx = 0;
            if (s.status == "playing" && static_cast<int>(s.players.size()) < 2) {
                s.status = "finished";
                s.winnerId = s.players[0].userId;
                s.statusNote = "Opponent left — " + s.players[0].displayName + " wins!";
            }
        }
        bumpRoomLocked(oldRoom);
    }
}

} // namespace

GameActionResult TableGameManager::createGame(
    const std::string& roomId,
    const std::string& tableId,
    const std::string& gameType,
    int64_t userId,
    const std::string& displayName
) {
    GameActionResult res;
    if (roomId.empty()) { res.error = "Not in a server room."; return res; }
    if (!isValidGameType(gameType)) { res.error = "Unknown game type."; return res; }

    std::lock_guard<std::mutex> lock(g_gameMutex);
    removeUserFromPreviousGameLocked(userId);

    auto& rg = g_roomGames[roomId];

    // If a physical table already has a waiting game, join it cleanly!
    if (!tableId.empty() && tableId != "open") {
        for (auto& kv : rg.sessions) {
            auto& s = kv.second;
            if (s.tableId == tableId && s.status == "waiting" && static_cast<int>(s.players.size()) < s.maxPlayers) {
                GamePlayer gp; gp.userId = userId; gp.displayName = displayName;
                s.players.push_back(std::move(gp));
                g_userActiveGame[userId] = {roomId, s.gameId};
                if (s.maxPlayers == 2 && static_cast<int>(s.players.size()) >= 2) {
                    s.status = "playing";
                    initGameBoard(s);
                }
                bumpRoomLocked(roomId);
                res.ok = true;
                res.gameId = s.gameId;
                return res;
            }
        }
    }

    GameSession s;
    s.gameId = "g" + std::to_string(g_nextGameSeq++);
    s.roomId = roomId;
    s.tableId = tableId.empty() ? "open" : tableId;
    s.gameType = gameType;
    s.status = "waiting";

    if (gameType == "uno")            { s.minPlayers = 2; s.maxPlayers = 20; }
    else if (gameType == "cards")     { s.minPlayers = 2; s.maxPlayers = 10; }
    else if (gameType == "ludo")      { s.minPlayers = 2; s.maxPlayers = 4; }
    else if (gameType == "carrom")    { s.minPlayers = 2; s.maxPlayers = 4; }
    else if (isSocialDeduction(gameType)) { s.minPlayers = 4; s.maxPlayers = 20; }
    else                              { s.minPlayers = 2; s.maxPlayers = 2; }

    GamePlayer gp; gp.userId = userId; gp.displayName = displayName;
    s.players.push_back(std::move(gp));
    initGameBoard(s);

    std::string createdId = s.gameId;
    rg.sessions[createdId] = std::move(s);
    g_userActiveGame[userId] = {roomId, createdId};
    bumpRoomLocked(roomId);

    res.ok = true;
    res.gameId = createdId;
    return res;
}

GameActionResult TableGameManager::joinGame(
    const std::string& roomId,
    const std::string& gameId,
    int64_t userId,
    const std::string& displayName
) {
    GameActionResult res;
    std::lock_guard<std::mutex> lock(g_gameMutex);
    auto rit = g_roomGames.find(roomId);
    if (rit == g_roomGames.end()) { res.error = "No active games in this server."; return res; }
    auto git = rit->second.sessions.find(gameId);
    if (git == rit->second.sessions.end()) { res.error = "Game not found."; return res; }

    GameSession& s = git->second;
    if (findPlayerIdx(s, userId) >= 0) { res.ok = true; res.gameId = s.gameId; return res; }
    if (s.status != "waiting") { res.error = "Game already started."; return res; }
    if (static_cast<int>(s.players.size()) >= s.maxPlayers) { res.error = "Game is full."; return res; }

    removeUserFromPreviousGameLocked(userId);
    git = g_roomGames[roomId].sessions.find(gameId);
    if (git == g_roomGames[roomId].sessions.end()) { res.error = "Game closed."; return res; }

    GameSession& target = git->second;
    GamePlayer gp; gp.userId = userId; gp.displayName = displayName;
    target.players.push_back(std::move(gp));
    g_userActiveGame[userId] = {roomId, target.gameId};

    // Strict 2-player games auto-start when Player 2 joins; multi-player games let Host click Start!
    if (target.maxPlayers == 2 && static_cast<int>(target.players.size()) >= 2) {
        target.status = "playing";
        initGameBoard(target);
    }

    bumpRoomLocked(roomId);
    res.ok = true;
    res.gameId = target.gameId;
    return res;
}

GameActionResult TableGameManager::startGame(
    const std::string& roomId,
    const std::string& gameId,
    int64_t userId
) {
    GameActionResult res;
    std::lock_guard<std::mutex> lock(g_gameMutex);
    auto rit = g_roomGames.find(roomId);
    if (rit == g_roomGames.end()) { res.error = "Room not found."; return res; }
    auto git = rit->second.sessions.find(gameId);
    if (git == rit->second.sessions.end()) { res.error = "Game not found."; return res; }

    GameSession& s = git->second;
    if (s.players.empty() || s.players[0].userId != userId) {
        res.error = "Only the host can start the game.";
        return res;
    }
    if (static_cast<int>(s.players.size()) < s.minPlayers) {
        res.error = "Need at least " + std::to_string(s.minPlayers) + " players to start.";
        return res;
    }
    s.status = "playing";
    initGameBoard(s);
    bumpRoomLocked(roomId);
    res.ok = true;
    res.gameId = s.gameId;
    return res;
}

GameActionResult TableGameManager::makeMove(
    const std::string& roomId,
    const std::string& gameId,
    int64_t userId,
    const GameMoveInput& move
) {
    GameActionResult res;
    std::lock_guard<std::mutex> lock(g_gameMutex);
    auto rit = g_roomGames.find(roomId);
    if (rit == g_roomGames.end()) { res.error = "Room not found."; return res; }
    auto git = rit->second.sessions.find(gameId);
    if (git == rit->second.sessions.end()) { res.error = "Game not found."; return res; }

    GameSession& s = git->second;
    if (s.status != "playing") { res.error = "Game is not active."; return res; }

    int pIdx = findPlayerIdx(s, userId);
    if (pIdx < 0) { res.error = "You are not in this game."; return res; }

    // --- SOCIAL DEDUCTION: MAFIA & WEREWOLF (Simultaneous Night & Day Voting!) ---
    if (isSocialDeduction(s.gameType)) {
        auto& pl = s.players[pIdx];
        if (!pl.alive) { res.error = "You have been eliminated (spectating)."; return res; }

        if (move.action == "night" && s.sdPhase == "night") {
            if (pl.secretRole == "villager") { res.error = "Villagers sleep at night."; return res; }
            int tIdx = findPlayerIdx(s, move.targetId);
            if (tIdx < 0 || !s.players[tIdx].alive) { res.error = "Choose a living player."; return res; }
            pl.nightTarget = move.targetId;

            // Check if all alive active-night roles have submitted!
            bool allReady = true;
            for (const auto& p : s.players) {
                if (p.alive && p.secretRole != "villager" && p.nightTarget == 0) {
                    allReady = false; break;
                }
            }
            if (allReady) resolveSocialDeductionNight(s);
            bumpRoomLocked(roomId);
            res.ok = true; res.gameId = s.gameId;
            return res;
        }

        if (move.action == "vote" && s.sdPhase == "day") {
            int tIdx = findPlayerIdx(s, move.targetId);
            if (tIdx < 0 || !s.players[tIdx].alive) { res.error = "Vote for a living player."; return res; }
            pl.voteTarget = move.targetId;

            bool allVoted = true;
            for (const auto& p : s.players) {
                if (p.alive && p.voteTarget == 0) { allVoted = false; break; }
            }
            if (allVoted) resolveSocialDeductionDay(s);
            bumpRoomLocked(roomId);
            res.ok = true; res.gameId = s.gameId;
            return res;
        }

        if (move.action == "advance" && pIdx == 0) {
            if (s.sdPhase == "night") resolveSocialDeductionNight(s);
            else resolveSocialDeductionDay(s);
            bumpRoomLocked(roomId);
            res.ok = true; res.gameId = s.gameId;
            return res;
        }

        res.error = "Invalid phase action.";
        return res;
    }

    // UNO shout anytime with <= 2 cards
    if (s.gameType == "uno" && move.action == "uno") {
        if (s.players[pIdx].hand.size() <= 2) {
            s.players[pIdx].saidUno = true;
            s.statusNote = s.players[pIdx].displayName + " shouted UNO!";
            bumpRoomLocked(roomId);
            res.ok = true; res.gameId = s.gameId;
            return res;
        }
        res.error = "Only shout UNO with 1-2 cards left.";
        return res;
    }

    if (pIdx != s.turnIdx) {
        res.error = "Not your turn.";
        return res;
    }

    // --- 1. TIC-TAC-TOE ---
    if (s.gameType == "ttt") {
        if (move.cell < 0 || move.cell >= 9 || s.tttBoard[move.cell] != 0) { res.error = "Invalid cell."; return res; }
        int mark = pIdx + 1;
        s.tttBoard[move.cell] = mark;
        static const int lines[8][3] = {{0,1,2},{3,4,5},{6,7,8},{0,3,6},{1,4,7},{2,5,8},{0,4,8},{2,4,6}};
        bool won = false;
        for (const auto& ln : lines) {
            if (s.tttBoard[ln[0]] == mark && s.tttBoard[ln[1]] == mark && s.tttBoard[ln[2]] == mark) {
                won = true; s.winCells = {ln[0], ln[1], ln[2]}; break;
            }
        }
        if (won) { s.status = "finished"; s.winnerId = userId; s.statusNote = s.players[pIdx].displayName + " wins!"; }
        else {
            bool full = true;
            for (int v : s.tttBoard) if (v == 0) { full = false; break; }
            if (full) { s.status = "finished"; s.isDraw = true; s.statusNote = "Draw!"; }
            else s.turnIdx = 1 - s.turnIdx;
        }
        bumpRoomLocked(roomId);
        res.ok = true; res.gameId = s.gameId;
        return res;
    }

    // --- 2. CONNECT 4 ---
    if (s.gameType == "c4") {
        if (move.col < 0 || move.col >= 7) { res.error = "Invalid column."; return res; }
        int row = -1;
        for (int r = 5; r >= 0; --r) if (s.c4Board[r * 7 + move.col] == 0) { row = r; break; }
        if (row < 0) { res.error = "Column is full."; return res; }
        int mark = pIdx + 1;
        s.c4Board[row * 7 + move.col] = mark;
        s.c4LastCell = row * 7 + move.col;
        const int dirs[4][2] = {{0,1},{1,0},{1,1},{1,-1}};
        bool won = false;
        for (const auto& d : dirs) {
            std::vector<int> line = {row * 7 + move.col};
            for (int sign : {-1, 1}) {
                int r = row + d[0] * sign, c = move.col + d[1] * sign;
                while (r >= 0 && r < 6 && c >= 0 && c < 7 && s.c4Board[r * 7 + c] == mark) {
                    line.push_back(r * 7 + c); r += d[0] * sign; c += d[1] * sign;
                }
            }
            if (line.size() >= 4) { won = true; s.winCells = line; break; }
        }
        if (won) { s.status = "finished"; s.winnerId = userId; s.statusNote = s.players[pIdx].displayName + " connects 4!"; }
        else {
            bool full = true;
            for (int c = 0; c < 7; ++c) if (s.c4Board[c] == 0) { full = false; break; }
            if (full) { s.status = "finished"; s.isDraw = true; s.statusNote = "Draw!"; }
            else s.turnIdx = 1 - s.turnIdx;
        }
        bumpRoomLocked(roomId);
        res.ok = true; res.gameId = s.gameId;
        return res;
    }

    // --- 3. CHECKERS ---
    if (s.gameType == "checkers") {
        if (move.from < 0 || move.from >= 64 || move.to < 0 || move.to >= 64) { res.error = "Invalid square."; return res; }
        if (s.chkMustFrom >= 0 && move.from != s.chkMustFrom) { res.error = "Continue your multi-jump!"; return res; }
        int piece = s.chkBoard[move.from];
        if (!chkIsOwner(piece, pIdx) || s.chkBoard[move.to] != 0) { res.error = "Illegal move."; return res; }
        int fr = move.from / 8, fc = move.from % 8, tr = move.to / 8, tc = move.to % 8;
        int dr = tr - fr, dc = tc - fc;
        if (std::abs(dr) != std::abs(dc) || (std::abs(dr) != 1 && std::abs(dr) != 2)) { res.error = "Move diagonally."; return res; }
        if (!chkIsKing(piece)) {
            if (pIdx == 0 && dr > 0) { res.error = "Move forward until kinged."; return res; }
            if (pIdx == 1 && dr < 0) { res.error = "Move forward until kinged."; return res; }
        }
        bool isJump = (std::abs(dr) == 2);
        if (!isJump && s.chkMustFrom >= 0) { res.error = "Must complete jump."; return res; }
        if (isJump) {
            int mr = (fr + tr) / 2, mc = (fc + tc) / 2;
            int mid = s.chkBoard[mr * 8 + mc];
            if (mid == 0 || chkIsOwner(mid, pIdx)) { res.error = "Nothing to jump over."; return res; }
            s.chkBoard[mr * 8 + mc] = 0;
        }
        s.chkBoard[move.from] = 0;
        bool crowned = false;
        if (pIdx == 0 && tr == 0 && piece == 1) { piece = 2; crowned = true; }
        if (pIdx == 1 && tr == 7 && piece == 3) { piece = 4; crowned = true; }
        s.chkBoard[move.to] = piece;
        if (isJump && !crowned && chkHasJumpFrom(s, pIdx, move.to)) {
            s.chkMustFrom = move.to; s.statusNote = "Multi-jump!";
        } else {
            s.chkMustFrom = -1;
            int opp = 1 - pIdx;
            if (!chkPlayerHasAnyMove(s, opp)) { s.status = "finished"; s.winnerId = userId; s.statusNote = s.players[pIdx].displayName + " wins!"; }
            else { s.turnIdx = opp; s.statusNote.clear(); }
        }
        bumpRoomLocked(roomId);
        res.ok = true; res.gameId = s.gameId;
        return res;
    }

    // --- 4 & 5. UNO (2-20P) & CLASSIC CARDS / CRAZY 8s (2-10P) ---
    if (s.gameType == "uno" || s.gameType == "cards") {
        auto& pl = s.players[pIdx];
        if (move.action == "draw") {
            drawCardTo(s, pIdx);
            s.statusNote = pl.displayName + " drew a card";
            s.turnIdx = nextTurnIdx(s, pIdx, 1);
            bumpRoomLocked(roomId);
            res.ok = true; res.gameId = s.gameId;
            return res;
        }
        if (move.cardIdx < 0 || move.cardIdx >= static_cast<int>(pl.hand.size())) { res.error = "Invalid card."; return res; }
        CardItem card = pl.hand[move.cardIdx];
        if (!canPlayCard(s, card)) { res.error = "Card does not match!"; return res; }

        bool isWild = (s.gameType == "uno" && card.color == "W") || (s.gameType == "cards" && card.value == "8");
        std::string chosenColor = card.color;
        if (isWild) {
            if (s.gameType == "uno") {
                chosenColor = (move.color == "R" || move.color == "Y" || move.color == "G" || move.color == "B") ? move.color : "R";
            } else {
                chosenColor = (move.color == "S" || move.color == "H" || move.color == "D" || move.color == "C") ? move.color : "S";
            }
        }

        pl.hand.erase(pl.hand.begin() + move.cardIdx);
        s.discard.push_back(card);
        s.activeColor = chosenColor;

        if (pl.hand.empty()) {
            s.status = "finished";
            s.winnerId = userId;
            s.statusNote = pl.displayName + (s.gameType == "uno" ? " wins UNO!" : " wins Cards!");
            bumpRoomLocked(roomId);
            res.ok = true; res.gameId = s.gameId;
            return res;
        }

        int step = 1;
        if ((s.gameType == "uno" && card.value == "R") || (s.gameType == "cards" && card.value == "Q")) {
            if (s.players.size() == 2) { step = 2; s.statusNote = pl.displayName + " reversed (Skip)!"; }
            else { s.playDir = -s.playDir; s.statusNote = pl.displayName + " reversed direction!"; }
        } else if ((s.gameType == "uno" && card.value == "S") || (s.gameType == "cards" && card.value == "J")) {
            step = 2; s.statusNote = pl.displayName + " skipped next player!";
        } else if ((s.gameType == "uno" && card.value == "+2") || (s.gameType == "cards" && card.value == "2")) {
            int victim = nextTurnIdx(s, pIdx, 1);
            drawCardTo(s, victim); drawCardTo(s, victim);
            step = 2; s.statusNote = s.players[victim].displayName + " drew +2!";
        } else if (s.gameType == "uno" && card.value == "+4") {
            int victim = nextTurnIdx(s, pIdx, 1);
            for (int k = 0; k < 4; ++k) drawCardTo(s, victim);
            step = 2; s.statusNote = s.players[victim].displayName + " drew +4!";
        } else {
            s.statusNote = (pl.hand.size() == 1) ? (pl.displayName + " has 1 card left!") : "";
        }

        s.turnIdx = nextTurnIdx(s, pIdx, step);
        bumpRoomLocked(roomId);
        res.ok = true; res.gameId = s.gameId;
        return res;
    }

    // --- 6. LUDO (2-4P) ---
    if (s.gameType == "ludo") {
        if (move.action == "roll") {
            if (s.ludoRolled) { res.error = "Already rolled — pick a token!"; return res; }
            std::uniform_int_distribution<int> d6(1, 6);
            s.ludoDice = d6(rng());
            s.ludoRolled = true;

            std::vector<int> validTokens;
            for (int t = 0; t < 4; ++t) if (ludoCanMoveToken(s, pIdx, t, s.ludoDice)) validTokens.push_back(t);
            if (validTokens.empty()) {
                s.statusNote = s.players[pIdx].displayName + " rolled " + std::to_string(s.ludoDice) + " (no moves)";
                s.ludoRolled = false;
                s.turnIdx = nextTurnIdx(s, pIdx, 1);
                bumpRoomLocked(roomId);
                res.ok = true; res.gameId = s.gameId;
                return res;
            }
            // Smart Auto-Move: if only 1 distinct token position can move (e.g. all in yard & rolled 6, or 1 pawn active), move it automatically!
            bool allSamePos = true;
            int firstProg = s.players[pIdx].ludoTokens[validTokens[0]];
            for (int ti : validTokens) {
                if (s.players[pIdx].ludoTokens[ti] != firstProg) { allSamePos = false; break; }
            }
            if (validTokens.size() == 1 || allSamePos) {
                int autoTok = validTokens[0];
                int& prog = s.players[pIdx].ludoTokens[autoTok];
                if (prog == -1) prog = 0;
                else prog += s.ludoDice;

                bool captured = false;
                int myGlobal = ludoGlobalTrack(pIdx, prog);
                if (myGlobal >= 0 && !ludoIsSafeSquare(myGlobal)) {
                    for (size_t op = 0; op < s.players.size(); ++op) {
                        if (static_cast<int>(op) == pIdx) continue;
                        for (int ot = 0; ot < 4; ++ot) {
                            if (ludoGlobalTrack(static_cast<int>(op), s.players[op].ludoTokens[ot]) == myGlobal) {
                                s.players[op].ludoTokens[ot] = -1;
                                captured = true;
                            }
                        }
                    }
                }
                bool allHome = true;
                for (int t = 0; t < 4; ++t) if (s.players[pIdx].ludoTokens[t] < 56) { allHome = false; break; }
                if (allHome) {
                    s.status = "finished";
                    s.winnerId = userId;
                    s.statusNote = s.players[pIdx].displayName + " wins Ludo!";
                } else {
                    bool bonus = (s.ludoDice == 6 || captured || prog == 56);
                    s.ludoRolled = false;
                    if (bonus) {
                        s.statusNote = s.players[pIdx].displayName + " rolled " + std::to_string(s.ludoDice) + (captured ? " & captured! Roll again!" : " — bonus roll!");
                    } else {
                        s.statusNote = s.players[pIdx].displayName + " rolled " + std::to_string(s.ludoDice);
                        s.turnIdx = nextTurnIdx(s, pIdx, 1);
                    }
                }
            } else {
                s.statusNote = s.players[pIdx].displayName + " rolled " + std::to_string(s.ludoDice) + " — pick a glowing token!";
            }
            bumpRoomLocked(roomId);
            res.ok = true; res.gameId = s.gameId;
            return res;
        }

        if (!s.ludoRolled) { res.error = "Roll the dice first!"; return res; }
        int tIdx = move.tokenIdx;
        if (tIdx < 0 || tIdx >= 4 || !ludoCanMoveToken(s, pIdx, tIdx, s.ludoDice)) {
            res.error = "Choose a highlighted token.";
            return res;
        }

        int& prog = s.players[pIdx].ludoTokens[tIdx];
        if (prog == -1) prog = 0;
        else prog += s.ludoDice;

        bool captured = false;
        int myGlobal = ludoGlobalTrack(pIdx, prog);
        if (myGlobal >= 0 && !ludoIsSafeSquare(myGlobal)) {
            for (size_t op = 0; op < s.players.size(); ++op) {
                if (static_cast<int>(op) == pIdx) continue;
                for (int ot = 0; ot < 4; ++ot) {
                    if (ludoGlobalTrack(static_cast<int>(op), s.players[op].ludoTokens[ot]) == myGlobal) {
                        s.players[op].ludoTokens[ot] = -1;
                        captured = true;
                    }
                }
            }
        }

        bool allHome = true;
        for (int t = 0; t < 4; ++t) if (s.players[pIdx].ludoTokens[t] < 56) { allHome = false; break; }
        if (allHome) {
            s.status = "finished";
            s.winnerId = userId;
            s.statusNote = s.players[pIdx].displayName + " wins Ludo!";
        } else {
            bool bonus = (s.ludoDice == 6 || captured || prog == 56);
            s.ludoRolled = false;
            if (bonus) {
                s.statusNote = s.players[pIdx].displayName + (captured ? " captured a token! Roll again!" : " gets a bonus roll!");
            } else {
                s.statusNote.clear();
                s.turnIdx = nextTurnIdx(s, pIdx, 1);
            }
        }
        bumpRoomLocked(roomId);
        res.ok = true; res.gameId = s.gameId;
        return res;
    }

    // --- 7. CARROM (2-4P with 2D Elastic Physics!) ---
    if (s.gameType == "carrom") {
        if (move.action != "strike") { res.error = "Drag & release to strike!"; return res; }
        simulateCarromShot(s, pIdx, move.sx, move.vx, move.vy);
        bumpRoomLocked(roomId);
        res.ok = true; res.gameId = s.gameId;
        return res;
    }

    res.error = "Unsupported game.";
    return res;
}

GameActionResult TableGameManager::rematch(
    const std::string& roomId,
    const std::string& gameId,
    int64_t userId
) {
    GameActionResult res;
    std::lock_guard<std::mutex> lock(g_gameMutex);
    auto rit = g_roomGames.find(roomId);
    if (rit == g_roomGames.end()) { res.error = "Room not found."; return res; }
    auto git = rit->second.sessions.find(gameId);
    if (git == rit->second.sessions.end()) { res.error = "Game not found."; return res; }

    GameSession& s = git->second;
    if (findPlayerIdx(s, userId) < 0) { res.error = "Not in this game."; return res; }
    if (static_cast<int>(s.players.size()) < s.minPlayers) {
        res.error = "Need at least " + std::to_string(s.minPlayers) + " players.";
        return res;
    }

    std::rotate(s.players.begin(), s.players.begin() + 1, s.players.end());
    s.status = "playing";
    initGameBoard(s);
    bumpRoomLocked(roomId);
    res.ok = true; res.gameId = s.gameId;
    return res;
}

void TableGameManager::leaveGame(const std::string&, const std::string&, int64_t userId) {
    std::lock_guard<std::mutex> lock(g_gameMutex);
    removeUserFromPreviousGameLocked(userId);
}

void TableGameManager::leaveAllForUser(int64_t userId) {
    std::lock_guard<std::mutex> lock(g_gameMutex);
    removeUserFromPreviousGameLocked(userId);
}

std::string TableGameManager::serializeViewerPayload(
    const std::string& roomId,
    int64_t viewerUserId,
    uint64_t& outVersion
) {
    std::lock_guard<std::mutex> lock(g_gameMutex);
    auto& rg = g_roomGames[roomId];
    outVersion = rg.version;

    std::ostringstream oss;
    oss << std::fixed << std::setprecision(4);
    oss << "{\"ok\":true,\"version\":" << rg.version << ",\"games\":[";
    bool firstG = true;
    const GameSession* myGame = nullptr;

    for (const auto& kv : rg.sessions) {
        const auto& s = kv.second;
        if (findPlayerIdx(s, viewerUserId) >= 0) myGame = &s;
        if (!firstG) oss << ",";
        firstG = false;
        oss << "{"
            << "\"gameId\":\"" << np::escapeJsonString(s.gameId) << "\","
            << "\"tableId\":\"" << np::escapeJsonString(s.tableId) << "\","
            << "\"gameType\":\"" << np::escapeJsonString(s.gameType) << "\","
            << "\"status\":\"" << np::escapeJsonString(s.status) << "\","
            << "\"playerCount\":" << s.players.size() << ","
            << "\"minPlayers\":" << s.minPlayers << ","
            << "\"maxPlayers\":" << s.maxPlayers << ","
            << "\"turnIdx\":" << s.turnIdx << ","
            << "\"hostName\":\"" << (s.players.empty() ? "" : np::escapeJsonString(s.players[0].displayName)) << "\","
            << "\"state3d\":{";
        if (s.gameType == "ttt") {
            oss << "\"board\":[";
            for (int i = 0; i < 9; ++i) { if (i) oss << ","; oss << s.tttBoard[i]; }
            oss << "]";
        } else if (s.gameType == "c4") {
            oss << "\"board\":[";
            for (int i = 0; i < 42; ++i) { if (i) oss << ","; oss << s.c4Board[i]; }
            oss << "]";
        } else if (s.gameType == "checkers") {
            oss << "\"board\":[";
            for (int i = 0; i < 64; ++i) { if (i) oss << ","; oss << s.chkBoard[i]; }
            oss << "]";
        } else if (s.gameType == "ludo") {
            oss << "\"dice\":" << s.ludoDice << ",\"tokens\":[";
            for (size_t pi = 0; pi < s.players.size(); ++pi) {
                if (pi) oss << ",";
                const auto& tk = s.players[pi].ludoTokens;
                oss << "[" << tk[0] << "," << tk[1] << "," << tk[2] << "," << tk[3] << "]";
            }
            oss << "]";
        } else if (s.gameType == "carrom") {
            oss << "\"coins\":[";
            for (size_t ci = 0; ci < s.carromCoins.size(); ++ci) {
                if (ci) oss << ",";
                const auto& cc = s.carromCoins[ci];
                oss << "{\"x\":" << cc.x << ",\"y\":" << cc.y << ",\"k\":" << cc.kind << ",\"p\":" << (cc.pocketed ? "true" : "false") << "}";
            }
            oss << "]";
        } else if (s.gameType == "uno" || s.gameType == "cards") {
            oss << "\"activeColor\":\"" << s.activeColor << "\",\"topC\":\""
                << (s.discard.empty() ? "" : s.discard.back().color) << "\",\"topV\":\""
                << (s.discard.empty() ? "" : s.discard.back().value) << "\",\"counts\":[";
            for (size_t pi = 0; pi < s.players.size(); ++pi) {
                if (pi) oss << ",";
                oss << s.players[pi].hand.size();
            }
            oss << "]";
        } else if (isSocialDeduction(s.gameType)) {
            oss << "\"phase\":\"" << s.sdPhase << "\",\"alive\":[";
            for (size_t pi = 0; pi < s.players.size(); ++pi) {
                if (pi) oss << ",";
                oss << (s.players[pi].alive ? "true" : "false");
            }
            oss << "]";
        }
        oss << "}}";
    }
    oss << "],\"activeGame\":";

    if (!myGame) {
        oss << "null}";
        return oss.str();
    }

    const GameSession& s = *myGame;
    int myIdx = findPlayerIdx(s, viewerUserId);
    oss << "{"
        << "\"gameId\":\"" << np::escapeJsonString(s.gameId) << "\","
        << "\"tableId\":\"" << np::escapeJsonString(s.tableId) << "\","
        << "\"gameType\":\"" << np::escapeJsonString(s.gameType) << "\","
        << "\"status\":\"" << np::escapeJsonString(s.status) << "\","
        << "\"minPlayers\":" << s.minPlayers << ","
        << "\"maxPlayers\":" << s.maxPlayers << ","
        << "\"myIdx\":" << myIdx << ","
        << "\"turnIdx\":" << s.turnIdx << ","
        << "\"winnerId\":" << s.winnerId << ","
        << "\"isDraw\":" << (s.isDraw ? "true" : "false") << ","
        << "\"note\":\"" << np::escapeJsonString(s.statusNote) << "\","
        << "\"players\":[";
    for (size_t i = 0; i < s.players.size(); ++i) {
        if (i > 0) oss << ",";
        const auto& pl = s.players[i];
        bool revealRole = (s.status == "finished") || (!pl.alive) || (static_cast<int>(i) == myIdx);
        // Teammate visibility for Mafia/Werewolves!
        if (!revealRole && myIdx >= 0 && isSocialDeduction(s.gameType)) {
            const std::string& myR = s.players[myIdx].secretRole;
            if ((myR == "mafia" && pl.secretRole == "mafia") || (myR == "wolf" && pl.secretRole == "wolf")) {
                revealRole = true;
            }
        }
        int voteCount = 0;
        if (isSocialDeduction(s.gameType) && s.sdPhase == "day") {
            for (const auto& voter : s.players) {
                if (voter.alive && voter.voteTarget == pl.userId) voteCount++;
            }
        }
        oss << "{"
            << "\"id\":" << pl.userId << ","
            << "\"name\":\"" << np::escapeJsonString(pl.displayName) << "\","
            << "\"cards\":" << pl.hand.size() << ","
            << "\"uno\":" << (pl.saidUno ? "true" : "false") << ","
            << "\"score\":" << pl.score << ","
            << "\"alive\":" << (pl.alive ? "true" : "false") << ","
            << "\"voted\":" << (pl.voteTarget > 0 ? "true" : "false") << ","
            << "\"votes\":" << voteCount << ","
            << "\"acted\":" << (pl.nightTarget > 0 ? "true" : "false") << ","
            << "\"role\":\"" << (revealRole ? np::escapeJsonString(pl.secretRole) : "") << "\"";
        if (s.gameType == "ludo") {
            oss << ",\"tokens\":[" << pl.ludoTokens[0] << "," << pl.ludoTokens[1] << "," << pl.ludoTokens[2] << "," << pl.ludoTokens[3] << "]";
        }
        oss << "}";
    }
    oss << "]";

    if (s.gameType == "ttt") {
        oss << ",\"board\":[";
        for (int i = 0; i < 9; ++i) { if (i) oss << ","; oss << s.tttBoard[i]; }
        oss << "],\"winCells\":[";
        for (size_t i = 0; i < s.winCells.size(); ++i) { if (i) oss << ","; oss << s.winCells[i]; }
        oss << "]";
    } else if (s.gameType == "c4") {
        oss << ",\"board\":[";
        for (int i = 0; i < 42; ++i) { if (i) oss << ","; oss << s.c4Board[i]; }
        oss << "],\"lastCell\":" << s.c4LastCell << ",\"winCells\":[";
        for (size_t i = 0; i < s.winCells.size(); ++i) { if (i) oss << ","; oss << s.winCells[i]; }
        oss << "]";
    } else if (s.gameType == "checkers") {
        oss << ",\"board\":[";
        for (int i = 0; i < 64; ++i) { if (i) oss << ","; oss << s.chkBoard[i]; }
        oss << "],\"mustFrom\":" << s.chkMustFrom;
    } else if (s.gameType == "uno" || s.gameType == "cards") {
        oss << ",\"activeColor\":\"" << s.activeColor << "\","
            << "\"dir\":" << s.playDir << ","
            << "\"deckCount\":" << s.deck.size() << ","
            << "\"topCard\":";
        if (s.discard.empty()) oss << "null";
        else oss << "{\"c\":\"" << s.discard.back().color << "\",\"v\":\"" << s.discard.back().value << "\"}";
        oss << ",\"myHand\":[";
        if (myIdx >= 0) {
            const auto& h = s.players[myIdx].hand;
            for (size_t i = 0; i < h.size(); ++i) {
                if (i) oss << ",";
                oss << "{\"c\":\"" << h[i].color << "\",\"v\":\"" << h[i].value << "\","
                    << "\"ok\":" << (canPlayCard(s, h[i]) ? "true" : "false") << "}";
            }
        }
        oss << "]";
    } else if (s.gameType == "ludo") {
        oss << ",\"dice\":" << s.ludoDice << ",\"rolled\":" << (s.ludoRolled ? "true" : "false");
    } else if (s.gameType == "carrom") {
        oss << ",\"shotSeq\":" << s.carromShotSeq << ",\"coins\":[";
        for (size_t i = 0; i < s.carromCoins.size(); ++i) {
            if (i) oss << ",";
            const auto& c = s.carromCoins[i];
            oss << "{\"x\":" << c.x << ",\"y\":" << c.y << ",\"k\":" << c.kind << ",\"p\":" << (c.pocketed ? "true" : "false") << "}";
        }
        oss << "]";
    } else if (isSocialDeduction(s.gameType)) {
        oss << ",\"phase\":\"" << s.sdPhase << "\","
            << "\"round\":" << s.sdRound << ","
            << "\"winnerTeam\":\"" << s.sdWinnerTeam << "\","
            << "\"myClue\":\"" << (myIdx >= 0 ? np::escapeJsonString(s.players[myIdx].privateClue) : "") << "\"";
    }

    oss << "}}";
    return oss.str();
}

bool TableGameManager::waitForRoomGameChange(
    const std::string& roomId,
    uint64_t lastVersion,
    int maxWaitMs
) {
    std::unique_lock<std::mutex> lock(g_gameMutex);
    return g_gameCv.wait_for(lock, std::chrono::milliseconds(maxWaitMs), [&]() {
        auto it = g_roomGames.find(roomId);
        if (it == g_roomGames.end()) return false;
        return it->second.version != lastVersion;
    });
}

} // namespace imagica
