// Mẫu PHỤ ĐỀ KARAOKE: dựa trên remotion-template của Video Alchemy (Bootoshi, MIT).
// Phụ đề hiện theo trang (~1,4 giây), từ đang nói đổi màu; cảnh chèn phủ kín khung, tiếng nói vẫn chạy bên dưới.
// Props do scripts/phu_de_karaoke.py tạo; thời gian theo giây của media/cut.mp4.
import React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { loadFont } from "@remotion/google-fonts/Montserrat";

const f = loadFont("normal", { weights: ["800"] as any, subsets: ["latin", "vietnamese"] as any });

type Tok = { text: string; start: number };
type Page = { start: number; end: number; tokens: Tok[] };
type Broll = { src: string; t: number; dur: number; start?: number };
export type KaraokeProps = {
  video: string; duration: number; pages: Page[]; broll: Broll[];
  highlight?: string; fontSize?: number; bottom?: number; music?: string; musicVolume?: number;
};

const PageView: React.FC<{ page: Page; p: KaraokeProps }> = ({ page, p }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = page.start + frame / fps;
  let active = -1;
  page.tokens.forEach((k, i) => { if (k.start <= t) active = i; }); // quét tới: không nháy giữa hai từ
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: p.bottom ?? 420, paddingLeft: 80, paddingRight: 80 }}>
      <div style={{ fontSize: p.fontSize ?? 76, fontWeight: 800, fontFamily: f.fontFamily, color: "white", textAlign: "center", lineHeight: 1.2,
                    textShadow: "0 4px 20px rgba(0,0,0,0.9), 0 2px 6px rgba(0,0,0,0.95)" }}>
        {page.tokens.map((k, i) => (
          <span key={i} style={{ color: i === active ? p.highlight ?? "#FF9F1C" : "white" }}>{(i ? " " : "") + k.text}</span>
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const PhuDeKaraoke: React.FC<KaraokeProps> = (p) => {
  const { fps, durationInFrames } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
      <OffthreadVideo src={staticFile(p.video)} />
      {p.broll.map((b, i) => (
        <Sequence key={i} from={Math.round(b.t * fps)} durationInFrames={Math.max(1, Math.round(b.dur * fps))}>
          <OffthreadVideo src={staticFile(b.src)} muted startFrom={Math.round((b.start ?? 0) * fps)}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </Sequence>
      ))}
      {p.pages.map((pg, i) => (
        <Sequence key={"p" + i} from={Math.round(pg.start * fps)} durationInFrames={Math.max(1, Math.round((pg.end - pg.start) * fps))}>
          <PageView page={pg} p={p} />
        </Sequence>
      ))}
      {p.music && <Audio src={staticFile(p.music)} loop
        volume={(fr) => (p.musicVolume ?? 0.08) * interpolate(fr, [durationInFrames - 30, durationInFrames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />}
    </AbsoluteFill>
  );
};
