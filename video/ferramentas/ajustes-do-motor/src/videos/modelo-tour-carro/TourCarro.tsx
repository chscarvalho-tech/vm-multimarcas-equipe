/* =====================================================================================
   videos/modelo-tour-carro: MODELO para vídeo GRAVADO NO CELULAR (tour do carro, entrega de chave,
   carro do dia) da VM Multimarcas. 1080x1920, 30 fps.

   Camadas:
   1. o vídeo gravado (public/<nome>/bruto.mp4), cobrindo a tela, com escurecimento leve embaixo;
   2. a legenda animada sincronizada com a fala (tempos.json da transcrição): 3 palavras por vez,
      branca com contorno, a palavra falada na cor de destaque (o estilo dos cortes aprovados);
   3. o CARTÃO DO CARRO (modelo + ano, km, preço) entrando de lado no começo, como placa de oferta;
   4. o FECHAMENTO (logo, endereço, WhatsApp) nos últimos segundos.

   Para um vídeo novo: copie esta pasta para src/videos/<nome>/, troque o tempos.json, ajuste a CONFIG
   e registre no Root.tsx. Sem fala: deixe "palavras" vazio no tempos.json e a legenda some.
   Margens do vertical: nada importante nos 250 px de cima nem nos 380 px de baixo.
   ===================================================================================== */
import React, { useEffect, useState } from 'react';
import { AbsoluteFill, cancelRender, Composition, continueRender, delayRender, Easing, Img, interpolate, OffthreadVideo, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Fontes } from '../../base/Fontes';
import { PALETA } from '../../tema';
import { criarTempos, type TemposJson } from '../../tempos';
import TEMPOS from './tempos.json';

export type ConfigTour = {
  /** pasta em public/ com bruto.mp4 (e logo.png, se houver) */
  pasta: string;
  /** usar o vídeo gravado? false = fundo da marca (para testar sem vídeo) */
  comVideo: boolean;
  /** segundos do vídeo gravado onde começar */
  inicioBruto: number;
  duracaoS: number;
  tempos: TemposJson;
  carro: { modelo: string; ano: string; km: string; preco: string; selo?: string };
  /** quando o cartão aparece e some (s) */
  cartao: [number, number];
  fechamento: { linha1: string; linha2: string; linha3: string; segundos: number; logo?: string };
  cores: { destaque: string; escuro: string; claro: string };
};

const W = 1080;
const H = 1920;
const FPS = 30;
const FONTE_TITULO = "'Archivo Black', Inter, sans-serif";

/* Archivo Black (OFL) de public/fonts: a letra de "placa de oferta" da VM. */
let archivo: Promise<void> | null = null;
const carregarArchivo = () => (archivo ??= new FontFace('Archivo Black', `url(${staticFile('fonts/ArchivoBlack-Regular.ttf')}) format('truetype')`)
  .load().then((f) => { (document.fonts as unknown as { add: (f: FontFace) => void }).add(f); }));
const FonteTitulo: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pronto, setPronto] = useState(false);
  const [h] = useState(() => delayRender('archivo-black'));
  useEffect(() => { carregarArchivo().then(() => setPronto(true)).catch((e) => cancelRender(e)); }, []);
  useEffect(() => { if (pronto) continueRender(h); }, [pronto, h]);
  return pronto ? <>{children}</> : null;
};
const FONTE_TEXTO = "Inter, 'Helvetica Neue', Arial, sans-serif";

const CONFIG_PADRAO: ConfigTour = {
  pasta: 'modelo-tour-carro',
  comVideo: false,
  inicioBruto: 0,
  duracaoS: 9,
  tempos: TEMPOS as TemposJson,
  carro: { modelo: 'Gol 1.6 MSI', ano: '2017', km: '137 mil km', preco: 'R$ 45.900', selo: 'CHEGOU' },
  cartao: [0.6, 6.5],
  fechamento: { linha1: 'VM MULTIMARCAS', linha2: 'Av. Santo Antônio, 2579 · Marília', linha3: 'Chama no WhatsApp', segundos: 2.2 },
  cores: { destaque: '#F2B705', escuro: '#0E1116', claro: '#F5F5F2' },
};

/* ---------- legenda: 3 palavras por vez, a falada em destaque ---------- */
const Legenda: React.FC<{ p: ConfigTour }> = ({ p }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const T = criarTempos(p.tempos);
  const palavras = T.PALAVRAS;
  if (!palavras.length) return null;
  const grupos: (typeof palavras)[] = [];
  for (let i = 0; i < palavras.length; i += 3) grupos.push(palavras.slice(i, i + 3));
  const g = grupos.find((gr, i) => t >= gr[0].s - 0.05 && t < (grupos[i + 1]?.[0].s ?? gr[gr.length - 1].e + 0.6));
  if (!g) return null;
  const entrada = spring({ frame: frame - Math.round(g[0].s * FPS), fps: FPS, config: { damping: 18, stiffness: 220 } });
  return (
    <div style={{ position: 'absolute', left: 90, right: 90, top: 1230, display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: '0 22px', transform: `scale(${0.9 + 0.1 * entrada})`, opacity: entrada }}>
      {g.map((w, i) => {
        const falando = t >= w.s && t < w.e + 0.08;
        return (
          <span key={i} style={{
            fontFamily: FONTE_TITULO, fontSize: 92, lineHeight: 1.1, textTransform: 'uppercase',
            color: falando ? p.cores.destaque : p.cores.claro,
            WebkitTextStroke: `10px ${p.cores.escuro}`, paintOrder: 'stroke fill',
            textShadow: '0 6px 24px rgba(0,0,0,.45)',
          }}>{w.t.replace(/[.,!?;:]+$/, '')}</span>
        );
      })}
    </div>
  );
};

/* ---------- cartão do carro: placa de oferta com canto cortado e sombra dura ---------- */
const CartaoCarro: React.FC<{ p: ConfigTour }> = ({ p }) => {
  const frame = useCurrentFrame();
  const [ini, fim] = p.cartao;
  const fIni = Math.round(ini * FPS);
  const fFim = Math.round(fim * FPS);
  if (frame < fIni || frame > fFim + 12) return null;
  const entra = spring({ frame: frame - fIni, fps: FPS, config: { damping: 16, stiffness: 160 } });
  const sai = interpolate(frame, [fFim, fFim + 12], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic) });
  const x = interpolate(entra, [0, 1], [-700, 0]) - sai * 700;
  const preco = spring({ frame: frame - fIni - 8, fps: FPS, config: { damping: 12, stiffness: 200 } });
  return (
    <div style={{ position: 'absolute', left: 60, top: 300, transform: `translateX(${x}px)` }}>
      {p.carro.selo ? (
        <div style={{ display: 'inline-block', background: p.cores.destaque, color: p.cores.escuro, fontFamily: FONTE_TITULO, fontSize: 34, padding: '8px 26px 8px 18px', clipPath: 'polygon(0 0, 100% 0, 90% 100%, 0 100%)', marginBottom: 14, letterSpacing: 1 }}>{p.carro.selo}</div>
      ) : null}
      <div style={{ background: p.cores.escuro, color: p.cores.claro, padding: '26px 34px 24px', clipPath: 'polygon(0 0, 100% 0, 100% 78%, 93% 100%, 0 100%)', boxShadow: '12px 12px 0 rgba(0,0,0,.35)', minWidth: 560 }}>
        <div style={{ fontFamily: FONTE_TITULO, fontSize: 64, lineHeight: 1 }}>{p.carro.modelo}</div>
        <div style={{ fontFamily: FONTE_TEXTO, fontWeight: 600, fontSize: 36, marginTop: 12, opacity: 0.85 }}>{p.carro.ano}  ·  {p.carro.km}</div>
      </div>
      <div style={{ display: 'inline-block', marginTop: -4, marginLeft: 34, background: p.cores.destaque, color: p.cores.escuro, fontFamily: FONTE_TITULO, fontSize: 72, padding: '10px 30px', transform: `scale(${0.6 + 0.4 * preco}) rotate(-2deg)`, transformOrigin: 'left center', boxShadow: '10px 10px 0 rgba(0,0,0,.35)' }}>{p.carro.preco}</div>
    </div>
  );
};

/* ---------- fechamento ---------- */
const Fechamento: React.FC<{ p: ConfigTour }> = ({ p }) => {
  const frame = useCurrentFrame();
  const a = spring({ frame, fps: FPS, config: { damping: 18, stiffness: 140 } });
  const linha = (atraso: number) => spring({ frame: frame - atraso, fps: FPS, config: { damping: 20 } });
  return (
    <AbsoluteFill style={{ background: p.cores.escuro, opacity: a, justifyContent: 'center', alignItems: 'center', flexDirection: 'column', gap: 26 }}>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 820, height: 260, background: p.cores.destaque, clipPath: 'polygon(0 18%, 100% 0, 100% 82%, 0 100%)', opacity: 0.12 * a }} />
      {p.fechamento.logo ? <Img src={staticFile(`${p.pasta}/${p.fechamento.logo}`)} style={{ width: 360, transform: `scale(${0.85 + 0.15 * a})` }} /> : (
        <div style={{ fontFamily: FONTE_TITULO, fontSize: 92, color: p.cores.claro, transform: `scale(${0.85 + 0.15 * a})` }}>{p.fechamento.linha1}</div>
      )}
      <div style={{ fontFamily: FONTE_TEXTO, fontWeight: 600, fontSize: 42, color: p.cores.claro, opacity: linha(8), transform: `translateY(${(1 - linha(8)) * 30}px)` }}>{p.fechamento.linha2}</div>
      <div style={{ fontFamily: FONTE_TITULO, fontSize: 56, color: p.cores.escuro, background: p.cores.destaque, padding: '12px 34px', opacity: linha(16), transform: `translateY(${(1 - linha(16)) * 30}px)`, boxShadow: '10px 10px 0 rgba(0,0,0,.4)' }}>{p.fechamento.linha3}</div>
    </AbsoluteFill>
  );
};

export const TourCarro: React.FC<{ p: ConfigTour }> = ({ p }) => {
  const { durationInFrames } = useVideoConfig();
  const fimFech = Math.round(p.fechamento.segundos * FPS);
  return (
    <Fontes><FonteTitulo>
    <AbsoluteFill style={{ background: p.cores.escuro }}>
      {p.comVideo ? (
        <OffthreadVideo src={staticFile(`${p.pasta}/bruto.mp4`)} trimBefore={Math.round(p.inicioBruto * FPS)} style={{ width: W, height: H, objectFit: 'cover' }} />
      ) : (
        <AbsoluteFill style={{ background: `linear-gradient(160deg, ${PALETA.fundo} 0%, ${p.cores.escuro} 60%, #1E242C 100%)` }} />
      )}
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(0,0,0,.25) 0%, rgba(0,0,0,0) 22%, rgba(0,0,0,0) 55%, rgba(0,0,0,.55) 100%)' }} />
      <CartaoCarro p={p} />
      <Legenda p={p} />
      <Sequence from={durationInFrames - fimFech}>
        <Fechamento p={p} />
      </Sequence>
    </AbsoluteFill>
    </FonteTitulo></Fontes>
  );
};

/** Registre no Root.tsx: <ComposicaoTourCarro /> (modelo) ou crie a sua com outra CONFIG. */
export const ComposicaoTourCarro: React.FC<{ id?: string; config?: Partial<ConfigTour> }> = ({ id = 'Modelo-Tour-Carro', config }) => {
  const p = { ...CONFIG_PADRAO, ...config } as ConfigTour;
  return <Composition id={id} component={TourCarro} durationInFrames={Math.round(p.duracaoS * FPS)} fps={FPS} width={W} height={H} defaultProps={{ p }} />;
};
