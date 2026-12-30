package com.presnap.engine.matchup;

import org.junit.jupiter.api.Test;

import static com.presnap.engine.receiving.SnapParticipation.*;
import static org.assertj.core.api.Assertions.assertThat;

class TeammateAbsenceTests {
    @Test
    void anySnapConfirmsPlayButMissingOrConflictingEvidenceIsUnknown() {
        assertThat(from(1, null, null, false)).isEqualTo(PLAYED);
        assertThat(from(0, 1, 0, false)).isEqualTo(PLAYED);
        assertThat(from(0, 0, 1, false)).isEqualTo(PLAYED);
        assertThat(from(0, 0, 0, false)).isEqualTo(DID_NOT_PLAY);
        assertThat(from(0, 0, null, false)).isEqualTo(PARTICIPATION_UNKNOWN);
        assertThat(from(0, 0, 0, true)).isEqualTo(PARTICIPATION_UNKNOWN);
        var pending = new TeammateRepository.Evidence("g", 1, false, "id", "Name", "WR", "DET", 0, 0, 0, false);
        assertThat(pending.status()).isEqualTo(PARTICIPATION_UNKNOWN);
    }

    @Test
    void regularRequiresThreeQualifyingGamesAndAtLeastHalf() {
        assertThat(regularGame(19)).isFalse();
        assertThat(regularGame(20)).isTrue();
        assertThat(regular(2, 2)).isFalse();
        assertThat(regular(3, 6)).isTrue();
        assertThat(regular(3, 7)).isFalse();
    }
}
