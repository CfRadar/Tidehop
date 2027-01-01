#pragma once

#include <cstdint>
#include <string>

namespace imagica {

struct SkribbleResult {
    bool ok = false;
    std::string error;
    bool closeGuess = false;
    bool correctGuess = false;
};

class SkribbleManager {
public:
    static constexpr int MAX_PLAYERS = 10;

    static SkribbleResult join(const std::string& roomId, int64_t userId, const std::string& displayName);
    static void leave(const std::string& roomId, int64_t userId);
    static void leaveAllForUser(int64_t userId);

    static SkribbleResult start(const std::string& roomId, int64_t userId);
    static SkribbleResult pickWord(const std::string& roomId, int64_t userId, int choiceIdx);
    static SkribbleResult pushStroke(const std::string& roomId, int64_t userId, const std::string& rawStrokeJson);
    static SkribbleResult undoStroke(const std::string& roomId, int64_t userId);
    static SkribbleResult clearBoard(const std::string& roomId, int64_t userId);
    static SkribbleResult submitGuess(const std::string& roomId, int64_t userId, const std::string& displayName, const std::string& text);

    // Serializes live Skribble state for ANY viewer in the room (spectators & players alike!)
    // Hides the secret word from non-drawers during drawing phase!
    static std::string serializeState(const std::string& roomId, int64_t viewerUserId, uint64_t& outVersion);

    static bool waitForChange(const std::string& roomId, uint64_t lastVersion, int maxWaitMs);
};

} // namespace imagica
