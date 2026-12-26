package com.presnap.engine.receiving;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class ReceivingSampleReaderTests {

    @Test
    void keepsZeroTargetGamesAndFractionalSnapShares() {
        var game = ReceivingSampleReader.parse(
                "id,Player,WR,DET,2025,3,game,BAL,0,0,0,0,0,0,0,12,0.25", 2);

        assertThat(game.targets()).isZero();
        assertThat(game.offenseSnaps()).isEqualTo(12);
        assertThat(game.offenseSnapShare()).isEqualTo(0.25);
    }

    @Test
    void reportsSourceAndLineForIncompleteRows() {
        assertThatThrownBy(() -> ReceivingSampleReader.parse("id,Player,", 7))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Line 7 of sample/receiving_2025_sample.csv")
                .hasMessageContaining("3 columns, expected 17");
    }
}
