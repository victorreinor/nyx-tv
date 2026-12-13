package app.nyx.tv;

import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.View;
import android.webkit.JavascriptInterface;

import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.TrackSelectionOverride;
import androidx.media3.common.Tracks;
import androidx.media3.common.text.Cue;
import androidx.media3.common.text.CueGroup;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.datasource.HttpDataSource;
import androidx.media3.exoplayer.DefaultLoadControl;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.ui.AspectRatioFrameLayout;
import androidx.media3.ui.PlayerView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/**
 * O pedaço do AVPlay da Samsung que o app usa (src/player/engine.ts), feito com ExoPlayer.
 * Os métodos chegam numa thread da WebView: os comandos vão para a principal, e as leituras
 * devolvem o último valor anotado.
 */
final class AvPlayer {
    interface Sink {
        void emit(String call);
    }

    private static final int TICK_MS = 500;
    /** Teto do buffer: o padrão do ExoPlayer passa de 100 MB, demais para o Fire Stick Lite (1 GB). */
    private static final int BUFFER_BYTES = 48 * 1024 * 1024;
    /** A legenda fica até o próximo aviso do ExoPlayer; o app pede uma duração. */
    private static final int SUBTITLE_MS = 15000;

    private final MainActivity activity;
    private final PlayerView view;
    private final Sink sink;
    private final Handler main = new Handler(Looper.getMainLooper());

    private ExoPlayer exo;
    private int session;
    private boolean prepared;
    private boolean started;
    private boolean buffering;
    private boolean seeking;
    private boolean subtitles;
    private int bufferSec;
    /** `bufferSec` com que o player atual foi criado: só ele obriga a criar outro. */
    private int builtBufferSec;

    private volatile long position;
    private volatile long duration;
    private volatile String state = "NONE";
    private volatile String tracks = "[]";
    private volatile String current = "[]";

    AvPlayer(MainActivity activity, PlayerView view, Sink sink) {
        this.activity = activity;
        this.view = view;
        this.sink = sink;
    }

    private final Runnable tick = new Runnable() {
        @Override
        public void run() {
            if (exo == null) return;
            read();
            if (exo.isPlaying()) sink.emit("time(" + session + "," + position + ")");
            main.postDelayed(this, TICK_MS);
        }
    };

    private void read() {
        position = Math.max(0, exo.getCurrentPosition());
        long d = exo.getDuration();
        duration = d == C.TIME_UNSET ? 0 : d;
    }

    /** Um ExoPlayer para todos os vídeos: criar outro a cada canal travava a troca no Fire Stick. */
    private ExoPlayer player() {
        if (exo != null && builtBufferSec == bufferSec) return exo;
        release();
        builtBufferSec = bufferSec;
        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setAllowCrossProtocolRedirects(true)
                .setUserAgent("Nyx/1.0 (Fire TV)");
        DefaultLoadControl.Builder load = new DefaultLoadControl.Builder().setTargetBufferBytes(BUFFER_BYTES);
        if (bufferSec > 0) {
            int ms = bufferSec * 1000;
            load.setBufferDurationsMs(Math.max(50000, ms), Math.max(50000, ms), ms, ms);
        }
        exo = new ExoPlayer.Builder(activity, new DefaultRenderersFactory(activity).setEnableDecoderFallback(true))
                .setMediaSourceFactory(new DefaultMediaSourceFactory(activity).setDataSourceFactory(http))
                .setLoadControl(load.build())
                .build();
        exo.addListener(listener());
        view.setPlayer(exo);
        // a legenda quem desenha é o app
        if (view.getSubtitleView() != null) view.getSubtitleView().setVisibility(View.GONE);
        return exo;
    }

    @JavascriptInterface
    public void open(int id, String url) {
        main.post(() -> {
            unload();
            session = id;
            Log.i("Nyx", "player open " + id + " " + Uri.parse(url).getLastPathSegment());
            ExoPlayer p = player();
            // faixas escolhidas no vídeo anterior não valem para este
            p.setTrackSelectionParameters(p.getTrackSelectionParameters().buildUpon()
                    .clearOverrides().setTrackTypeDisabled(C.TRACK_TYPE_TEXT, true).build());
            p.setMediaItem(MediaItem.fromUri(Uri.parse(url)));
            state = "IDLE";
        });
    }

    @JavascriptInterface
    public void prepare() {
        main.post(() -> {
            if (exo != null) exo.prepare();
        });
    }

    private Player.Listener listener() {
        return new Player.Listener() {
            @Override
            public void onPlaybackStateChanged(int s) {
                read();
                if (s == Player.STATE_BUFFERING) {
                    if (started && !buffering) {
                        buffering = true;
                        sink.emit("event(" + session + ",'onbufferingstart')");
                    }
                } else if (s == Player.STATE_READY) {
                    if (!prepared) {
                        prepared = true;
                        state = "READY";
                        sink.emit("prepared(" + session + ")");
                    }
                    if (seeking) {
                        seeking = false;
                        sink.emit("seeked(" + session + ")");
                    }
                    if (buffering) {
                        buffering = false;
                        sink.emit("event(" + session + ",'onbufferingcomplete')");
                    }
                } else if (s == Player.STATE_ENDED) {
                    main.removeCallbacks(tick);
                    sink.emit("event(" + session + ",'onstreamcompleted')");
                }
            }

            @Override
            public void onPlayerError(PlaybackException e) {
                Throwable cause = e.getCause();
                String http = cause instanceof HttpDataSource.InvalidResponseCodeException
                        ? " HTTP " + ((HttpDataSource.InvalidResponseCodeException) cause).responseCode : "";
                Log.w("Nyx", "player erro " + e.getErrorCodeName() + http);
                String msg = JSONObject.quote(e.getErrorCodeName() + http);
                if (!prepared) sink.emit("failed(" + session + "," + msg + ")");
                else sink.emit("event(" + session + ",'onerror'," + msg + ")");
            }

            @Override
            public void onTracksChanged(Tracks t) {
                readTracks(t);
            }

            @Override
            public void onCues(CueGroup group) {
                if (!subtitles) return;
                StringBuilder text = new StringBuilder();
                for (Cue cue : group.cues) {
                    if (cue.text == null) continue;
                    if (text.length() > 0) text.append('\n');
                    text.append(cue.text);
                }
                sink.emit("event(" + session + ",'onsubtitlechange'," + SUBTITLE_MS + "," + JSONObject.quote(text.toString()) + ")");
            }
        };
    }

    /** Faixas de um tipo, na ordem em que o ExoPlayer informa: o índice do AVPlay é a posição aqui. */
    private List<Tracks.Group> groups(Tracks all, int type) {
        List<Tracks.Group> out = new ArrayList<>();
        for (Tracks.Group g : all.getGroups()) if (g.getType() == type && g.isSupported()) out.add(g);
        return out;
    }

    private void readTracks(Tracks all) {
        JSONArray list = new JSONArray();
        JSONArray selected = new JSONArray();
        try {
            int[] types = {C.TRACK_TYPE_AUDIO, C.TRACK_TYPE_TEXT};
            String[] names = {"AUDIO", "TEXT"};
            for (int i = 0; i < types.length; i++) {
                List<Tracks.Group> gs = groups(all, types[i]);
                for (int n = 0; n < gs.size(); n++) {
                    Format f = gs.get(n).getTrackFormat(0);
                    JSONObject info = new JSONObject().put("language", f.language == null ? "" : f.language);
                    list.put(new JSONObject().put("type", names[i]).put("index", n).put("extra_info", info.toString()));
                    if (gs.get(n).isSelected()) selected.put(new JSONObject().put("type", names[i]).put("index", n));
                }
            }
        } catch (JSONException e) {
            return;
        }
        tracks = list.toString();
        current = selected.toString();
    }

    @JavascriptInterface
    public void setSelectTrack(String type, int index) {
        main.post(() -> {
            if (exo == null) return;
            int t = "TEXT".equals(type) ? C.TRACK_TYPE_TEXT : C.TRACK_TYPE_AUDIO;
            List<Tracks.Group> gs = groups(exo.getCurrentTracks(), t);
            if (index < 0 || index >= gs.size()) return;
            exo.setTrackSelectionParameters(exo.getTrackSelectionParameters().buildUpon()
                    .setTrackTypeDisabled(t, false)
                    .setOverrideForType(new TrackSelectionOverride(gs.get(index).getMediaTrackGroup(), 0))
                    .build());
        });
    }

    @JavascriptInterface
    public void setSilentSubtitle(boolean silent) {
        main.post(() -> {
            subtitles = !silent;
            if (exo == null) return;
            exo.setTrackSelectionParameters(exo.getTrackSelectionParameters().buildUpon()
                    .setTrackTypeDisabled(C.TRACK_TYPE_TEXT, silent).build());
        });
    }

    @JavascriptInterface
    public void play() {
        main.post(() -> {
            if (exo == null) return;
            started = true;
            exo.play();
            state = "PLAYING";
            activity.keepScreenOn(true);
            main.removeCallbacks(tick);
            main.post(tick);
        });
    }

    @JavascriptInterface
    public void pause() {
        main.post(() -> {
            if (exo == null) return;
            exo.pause();
            read();
            main.removeCallbacks(tick);
            state = "PAUSED";
            activity.keepScreenOn(false);
        });
    }

    @JavascriptInterface
    public void seekTo(double ms) {
        main.post(() -> {
            if (exo == null) return;
            seeking = true;
            exo.seekTo((long) ms);
            position = (long) ms;
        });
    }

    @JavascriptInterface
    public void stop() {
        main.post(this::unload);
    }

    @JavascriptInterface
    public void setDisplayMethod(String mode) {
        main.post(() -> view.setResizeMode("PLAYER_DISPLAY_MODE_FULL_SCREEN".equals(mode)
                ? AspectRatioFrameLayout.RESIZE_MODE_FILL
                : AspectRatioFrameLayout.RESIZE_MODE_FIT));
    }

    @JavascriptInterface
    public void setBuffer(int sec) {
        main.post(() -> bufferSec = sec);
    }

    @JavascriptInterface
    public double getCurrentTime() {
        return position;
    }

    @JavascriptInterface
    public double getDuration() {
        return duration;
    }

    @JavascriptInterface
    public String getState() {
        return state;
    }

    @JavascriptInterface
    public String getTotalTrackInfo() {
        return tracks;
    }

    @JavascriptInterface
    public String getCurrentStreamInfo() {
        return current;
    }

    /** Larga o vídeo atual e a conexão com o provedor. Só na thread principal. */
    private void unload() {
        main.removeCallbacks(tick);
        prepared = started = buffering = seeking = subtitles = false;
        if (exo != null) {
            // sem isto o próximo vídeo começaria sozinho, antes de o app mandar
            exo.setPlayWhenReady(false);
            exo.stop();
            exo.clearMediaItems();
        }
        position = duration = 0;
        state = "NONE";
        tracks = current = "[]";
        activity.keepScreenOn(false);
    }

    /** Desmonta o player (o app vai fechar). Só na thread principal. */
    void release() {
        unload();
        if (exo != null) {
            view.setPlayer(null);
            exo.release();
            exo = null;
        }
    }
}
