#pragma once

#include <cstdint>
#include <string>

namespace imagica {

struct GameMoveInput {
    std::string action;   // "move", "draw", "play", "uno", "roll", "strike", "night", "vote", "advance"
    int cell = -1;        // Tic-Tac-Toe (0..8)
    int col = -1;         // Connect 4 (0..6)
    int from = -1;        // Checkers (0..63)
    int to = -1;          // Checkers (0..63)
    int cardIdx = -1;     // UNO / Cards hand index
    std::string color;    // UNO color ("R","Y","G","B") or Cards suit ("S","H","D","C")
    int tokenIdx = -1;    // Ludo token index (0..3)
    int64_t targetId = 0; // Mafia / Werewolf target userId
    double sx = 0.0;      // Carrom striker baseline offset (-0.62 .. 0.62)
    double vx = 0.0;      // Carrom strike velocity X
    double vy = 0.0;      // Carrom strike velocity Y
};

struct GameActionResult {
    bool ok = false;
    std::string error;
    std::string gameId;
};

class TableGameManager {
public:
    static GameActionResult createGame(
        const std::string& roomId,
        const std::string& tableId,
        const std::string& gameType,
        int64_t userId,
        const std::string& displayName
    );

    static GameActionResult joinGame(
        const std::string& roomId,
        const std::string& gameId,
        int64_t userId,
        const std::string& displayName
    );

    static GameActionResult startGame(
        const std::string& roomId,
        const std::string& gameId,
        int64_t userId
    );

    static GameActionResult makeMove(
        const std::string& roomId,
        const std::string& gameId,
        int64_t userId,
        const GameMoveInput& move
    );

    static GameActionResult rematch(
        const std::string& roomId,
        const std::string& gameId,
        int64_t userId
    );

    static void leaveGame(
        const std::string& roomId,
        const std::string& gameId,
        int64_t userId
    );

    static void leaveAllForUser(int64_t userId);

    // Serializes both the room's active game list AND the viewer's active game state (with private hands/roles!)
    static std::string serializeViewerPayload(
        const std::string& roomId,
        int64_t viewerUserId,
        uint64_t& outVersion
    );

    static bool waitForRoomGameChange(
        const std::string& roomId,
        uint64_t lastVersion,
        int maxWaitMs
    );
};

} // namespace imagica
