package com.presnap.engine.matchup;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonUnwrapped;

/**
 * Adds an optional "actual" section beside a finished pregame response.
 * The pregame part keeps its own type, which has no field for a result, and its JSON does not change.
 */
public record Replay<T>(
        @JsonUnwrapped T pregame,
        @JsonInclude(JsonInclude.Include.NON_NULL) ActualResult actual) {
}
