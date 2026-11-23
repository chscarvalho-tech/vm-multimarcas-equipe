/* =====================================================================================
   videos/modelo-vertical: MODELO de vídeo vertical (1080x1920, Reels/TikTok/Shorts), 3 cenas.
   Da Edição de Vídeo com Claude (Altra). Copie esta pasta para src/videos/<nome>/, troque o
   tempos.json, ajuste a CONFIG e as cenas, e registre a composição no Root.tsx.

   - A paleta vem do src/tema.ts (PALETA), como em todo o motor.
   - Margens do vertical: texto entre x 90 e 990; livres os 250 px de cima e os 380 px de baixo.
   - Transições prontas para a tela alta: glitchRGB, chicoteLuz, flash, corteBatida, fusao, foco,
     flood, pontoAbre, estilhaca, estica (as props de tela alta estão em extraTransicao).
   Sem narração: node scripts/tempos-de-texto.mjs "frase 1 | frase 2 | frase 3" > src/videos/<nome>/tempos.json
   ===================================================================================== */
import React from 'react';
import { AbsoluteFill, Composition } from 'remotion';
import { Camera, Fagulhas, Faisca, Fala, FundoM, GradeChao, HUD, LinhaLuz, MiraLaser, Onda, Poeira, timecodeM, useLayoutFala, type ModoFala } from '../../blocos';
import { Flare } from '../../visual';
import { useCenaM } from '../../cena';
import { montarRoteiro, VideoMontado } from '../../montagem';
import { clamp01, CORM, FONTEM, janelaM, lerp, mola, TIPOM, type EstiloM } from '../../tema';
import { criarTempos, type TemposJson } from '../../tempos';
import TEMPOS from './tempos.json';
import { entrada, type NomeTransicao } from '../../transicoes/catalogo';

type Config = {
  codigo: string;
  nome: string;
  tempos: TemposJson;
  modos: [ModoFala, ModoFala, ModoFala];
  destaque1: string[];
  destaque2: string[];
  maiusculas3: boolean;
  mono: boolean;
  fina1: boolean;
  elementos: { chao: boolean; poeira: boolean; hud: boolean; mira: boolean; faisca: boolean; linha: boolean; onda: boolean; flare: boolean; grade: number };
  transicoes: [NomeTransicao, NomeTransicao];
  camera: number;
};

const W = 1080;
const H = 1920;
const FPS = 30;

const fam = (p: Config, e: EstiloM): EstiloM => (p.mono ? { ...e, familia: FONTEM.mono, tracking: -0.04, peso: Math.min(e.peso, 700) } : e);

const extraTransicao = (nome: NomeTransicao): Record<string, unknown> | undefined => {
  if (nome === 'chicoteLuz') return { yLuz: 980 };
  if (nome === 'estilhaca') return { impacto: [540, 900] };
  if (nome === 'pontoAbre') return { origem: [540, 900] };
  if (nome === 'flood') return { direcao: 90, yLinha: 960 };
  if (nome === 'estica') return { de: { x: 140, y: 880, w: 800, h: 120, r: 60 } };
  return undefined;
};

const ModeloVerticalComProps: React.FC<{ p: Config }> = ({ p }) => {
  const T = criarTempos(p.tempos);
  const duracao = Math.round((T.fimFala + 1.2) * FPS);
  const el = p.elementos;
  const fundo = (sem: string, f: number, brilho: [number, number]) => (
    <>
      <FundoM brilho={brilho} grade={el.grade} semente={sem} />
      {el.chao ? <GradeChao horizonte={1380} progresso={janelaM(f, 0, 40, 'sai')} /> : null}
      {el.poeira ? <Poeira semente={sem} /> : null}
    </>
  );
  const hud = (n: number, global: number) =>
    el.hud ? <HUD tl={`${p.codigo} / 0${n}`} tr={`REC ${timecodeM(global)}`} bl={p.nome.toUpperCase()} br="9:16 · 30 FPS" inicio={2} /> : null;

  const C1: React.FC = () => {
    const c = useCenaM();
    const f = c.frame;
    const fala = T.falaDaCena(1);
    const estilo = fam(p, p.fina1 ? { ...TIPOM.fina, tamanho: 104 } : { ...TIPOM.frase, tamanho: 100 });
    const props = { palavras: fala, x: W / 2, y: 820, alinhar: 'centro' as const, estilo, largura: 900, destaque: p.destaque1 };
    const lf = useLayoutFala(props);
    const ultimo = lf.itens[lf.itens.length - 1];
    const primeiro = lf.itens[0];
    const ponta = (q: number) => {
      let x = primeiro.x;
      for (const it of lf.itens) if (q >= it.q) x = it.x + it.w * clamp01((q - it.q) / Math.max(1, it.qFim - it.q));
      return x;
    };
    const yLinha = ultimo.base + 36;
    return (
      <AbsoluteFill>
        {fundo('e1', f, [50, 42])}
        <Camera zoom={[1, p.camera]} janela={[0, c.saidaInicio]}>
          {el.linha ? <LinhaLuz x1={Math.min(...lf.itens.map((i) => i.x)) - 20} x2={el.faisca ? ponta(f) + 6 : lerp(140, 940, janelaM(f, 4, 40, 'sai'))} y={yLinha} cabeca={0} espessura={3} /> : null}
          <Fala {...props} modo={p.modos[0]} cursor={false} cor={CORM.papel} />
          {el.faisca ? <Faisca x={ponta(f)} y={yLinha - 4} forca={1 - janelaM(f, ultimo.qFim + 4, ultimo.qFim + 14)} semente="e1f" /> : null}
          {el.onda ? <Onda f={f} q0={ultimo.q} x={ultimo.x + ultimo.w / 2} y={ultimo.base - 40} r1={300} /> : null}
        </Camera>
        {hud(1, c.global)}
      </AbsoluteFill>
    );
  };

  const C2: React.FC = () => {
    const c = useCenaM();
    const f = c.frame;
    const fala = T.falaDaCena(2);
    const props = { palavras: fala, x: W / 2, y: 760, alinhar: 'centro' as const, estilo: fam(p, { ...TIPOM.frase, tamanho: 108 }), largura: 900, destaque: p.destaque2 };
    const lf = useLayoutFala(props);
    const alvo = lf.itens.find((it) => p.destaque2.some((d) => it.texto.toLowerCase().startsWith(d.toLowerCase()))) ?? lf.itens[lf.itens.length - 1];
    const destino: [number, number] = [alvo.x + alvo.w / 2, alvo.base - 40];
    // a mira chega na palavra-chave (no mínimo 8 quadros de viagem, mesmo se ela for a primeira palavra)
    const a = janelaM(f, c.corteLocal, Math.max(c.corteLocal + 8, alvo.q), 'corte');
    const travou = mola(f, 'estalo', alvo.q);
    return (
      <AbsoluteFill>
        {fundo('e2', f, [55, 38])}
        <Camera zoom={[1.03, 1 + (p.camera - 1) * 0.6]} janela={[0, 40]} deriva={6}>
          {el.mira ? <MiraLaser x={lerp(880, destino[0], a)} y={lerp(380, destino[1], a)} raio={120 + 70 * (1 - travou)} opacidade={janelaM(f, 0, 6)} leitura={false} /> : null}
          <Fala {...props} modo={p.modos[1]} />
          {el.onda ? <Onda f={f} q0={alvo.q} x={destino[0]} y={destino[1]} r1={360} /> : null}
          {el.onda || el.faisca ? <Fagulhas f={f} q0={alvo.q + 1} x={destino[0]} y={destino[1]} n={22} raio={260} semente="e2-fag" /> : null}
        </Camera>
        {hud(2, c.global)}
      </AbsoluteFill>
    );
  };

  const C3: React.FC = () => {
    const c = useCenaM();
    const f = c.frame;
    const fala = T.falaDaCena(3);
    const maior = Math.max(...fala.map((w) => w.t.length));
    const tamanho = Math.round(Math.min(230, 880 / (maior * (p.mono ? 0.66 : 0.64))));
    const textos = p.maiusculas3 ? Object.fromEntries(fala.map((w, i) => [i, w.t.toUpperCase()])) : undefined;
    const props = { palavras: fala, x: W / 2, y: 860, alinhar: 'centro' as const, estilo: fam(p, { ...TIPOM.gigante, tamanho }), largura: 960, destaque: [fala.length - 1], textos };
    const lg = useLayoutFala(props);
    const g = lg.itens[lg.itens.length - 1];
    const linha = janelaM(f, g.q + 2, g.q + 14, 'sai');
    return (
      <AbsoluteFill>
        {fundo('e3', f, [50, 48])}
        <Camera zoom={[1.05, 1]} janela={[0, 30]}>
          <Fala {...props} modo={p.modos[2]} />
          {el.linha ? <LinhaLuz x1={g.x - 30} x2={g.x + g.w + 30} y={g.base + 44} progresso={linha} /> : null}
          {el.onda ? <Onda f={f} q0={g.q + 1} x={W / 2} y={g.base - tamanho * 0.35} r1={620} dur={22} /> : null}
          {el.flare ? <Flare x={g.x + g.w} y={g.base - tamanho * 0.7} forca={clamp01(1 - Math.abs(f - g.q - 8) / 14) * 1.2} /> : null}
        </Camera>
        {hud(3, c.global)}
      </AbsoluteFill>
    );
  };

  const cenas = montarRoteiro({
    cenasFala: T.CENAS_FALA,
    entradas: [null, entrada(p.transicoes[0], extraTransicao(p.transicoes[0])), entrada(p.transicoes[1], extraTransicao(p.transicoes[1]))],
    nomes: ['gancho', 'destaque', 'impacto'],
    duracao,
  });
  return <VideoMontado cenas={cenas} componentes={[C1, C2, C3]} audio={null} />;
};

/* ---------- CONFIG: o visual deste vídeo (troque pelo que está no direcao.md) ---------- */
const CONFIG: Config = {
  codigo: 'VID',
  nome: 'Meu video',
  tempos: TEMPOS as TemposJson,
  modos: ['maquina', 'sobe', 'slam'],
  destaque1: ['vídeo'],
  destaque2: ['edição'],
  maiusculas3: true,
  mono: false,
  fina1: true,
  elementos: { chao: true, poeira: true, hud: false, mira: true, faisca: true, linha: true, onda: true, flare: true, grade: 0.8 },
  transicoes: ['glitchRGB', 'chicoteLuz'],
  camera: 1.08,
};

const DURACAO = Math.round(((TEMPOS as TemposJson).fim_fala_s + 1.2) * FPS);

export const ModeloVertical: React.FC = () => <ModeloVerticalComProps p={CONFIG} />;

export const ComposicaoModeloVertical: React.FC = () => <Composition id="Modelo-Vertical" component={ModeloVertical} durationInFrames={DURACAO} fps={FPS} width={W} height={H} />;
