package com.presnap.engine.receiving;

/** Strict teammate evidence. A missing report cannot establish a missed game. */
public enum SnapParticipation {
    PLAYED, DID_NOT_PLAY, PARTICIPATION_UNKNOWN;

    public static SnapParticipation from(Integer offense, Integer defense, Integer special, boolean hasStats) {
        if (positive(offense) || positive(defense) || positive(special)) return PLAYED;
        if (!hasStats && Integer.valueOf(0).equals(offense) && Integer.valueOf(0).equals(defense)
                && Integer.valueOf(0).equals(special)) return DID_NOT_PLAY;
        return PARTICIPATION_UNKNOWN;
    }

    private static boolean positive(Integer snaps) {
        return snaps != null && snaps > 0;
    }

    public static boolean regularGame(Integer offense) {
        return offense != null && offense >= 20;
    }

    public static boolean regular(int qualifyingGames, int games) {
        return qualifyingGames >= 3 && qualifyingGames * 2 >= games;
    }
}
