package com.dullyyj.kids;

/** 긴급 호출을 못 보냈을 때 언제 다시 보내고 언제 다른 길(119 · 문자)을 권할지(s588). 안드로이드를 모르는 계산만 한다. */
final class SosRetry {
    /** 이만큼 지나도록 못 보내면 자동으로 다시 보내기를 멈춘다. */
    static final long OVER_MS = 10L * 60000L;

    private SosRetry() {
    }

    /** tries 번 못 보낸 뒤 다음에 다시 보낼 때까지 기다리는 시간. 처음엔 바로바로, 오래 끊기면 조금 뜸하게. */
    static long waitMs(int tries) {
        return tries <= 1 ? 1500L : tries == 2 ? 3000L : tries <= 12 ? 5000L : 10000L;
    }

    /** 119 · 문자를 권할 때인가: 세 번 못 보냈거나 20초가 지났다(그래도 뒤에서는 계속 다시 보낸다). */
    static boolean warn(int tries, long elapsedMs) {
        return tries >= 3 || (tries >= 1 && elapsedMs >= 20000L);
    }

    static boolean over(long elapsedMs) {
        return elapsedMs >= OVER_MS;
    }
}
