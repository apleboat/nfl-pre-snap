package com.presnap.engine.matchup;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

class ReplayComparisonTests {
    @Test
    void comparesWithSeparateWindowsAndPreservesZero() {
        var result = ReplayComparison.compare(5.0, List.of(0., 6., 6., 6.));
        assertThat(result.season()).isEqualTo(new ReplayComparison.Baseline(4, 4.5, 0.5, "above"));
        assertThat(result.last3()).isEqualTo(new ReplayComparison.Baseline(3, 6., -1., "below"));
        assertThat(ReplayComparison.compare(0., List.of(0.)).season().description()).isEqualTo("the same");
    }

    @Test
    void neverFillsMissingValuesOrReplacesMissingRecentGames() {
        var result = ReplayComparison.compare(null, Arrays.asList(12., 6., null, 3.));
        assertThat(result.season().average()).isEqualTo(7.);
        assertThat(result.season().difference()).isNull();
        assertThat(result.last3().average()).isNull();
        assertThat(ReplayComparison.compare(1., List.of()).season().description()).contains("No earlier");
        assertThat(ReplayComparison.compare(1., List.of(2.)).last3().description()).contains("Fewer");
    }

    @Test
    void directionRequiresStrictlyCrossingTheEarlierAverage() {
        assertThat(ReplayOutcomes.continued(true, 4, 5.)).isTrue();
        assertThat(ReplayOutcomes.continued(false, 4, 3.)).isTrue();
        assertThat(ReplayOutcomes.continued(false, 4, 4.)).isFalse();
        assertThat(ReplayOutcomes.continued(true, 4, null)).isNull();
    }
}
