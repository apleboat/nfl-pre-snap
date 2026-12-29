package com.presnap.engine.matchup;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;

import com.presnap.engine.matchup.SimilarMatchups.Average;
import com.presnap.engine.matchup.SimilarMatchups.Role;
import com.presnap.engine.receiving.Signal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

class SimilarMatchupsTests {
    private static Role receiver(int targets, double share, int snaps) {
        return new Role(List.of(1, 2, 3), Map.of("targets", new Average(3, (double) targets),
                "targetShare", new Average(3, share), "offenseSnapShare", new Average(snaps, .75)));
    }

    @Test
    void largestGapControlsEligibilityAndMissingDataCannotLookClose() {
        var limits = Signal.roleLimits("WR");
        var selected = receiver(7, .20, 3);
        assertThat(SimilarMatchups.distance(selected, receiver(4, .13, 3), limits)).isCloseTo(1, within(1e-9));
        assertThat(SimilarMatchups.distance(selected, receiver(7, .28, 3), limits)).isGreaterThan(1);
        assertThat(SimilarMatchups.distance(selected, receiver(7, .20, 2), limits)).isInfinite();
    }

    @Test
    void positionControlsTheWorkloadMetrics() {
        assertThat(SimilarMatchups.normalize("HB")).isEqualTo("RB");
        assertThat(SimilarMatchups.normalize("FB")).isEqualTo("FB");
        assertThat(Signal.roleLimits("RB")).containsEntry("carries", 5.0).containsEntry("targets", 3.0);
        assertThat(Signal.roleLimits("QB")).containsEntry("attempts", 8.0)
                .containsEntry("carries", 3.0).doesNotContainKey("targets");
        assertThat(Signal.roleLimits("K")).isEmpty();
    }
}
