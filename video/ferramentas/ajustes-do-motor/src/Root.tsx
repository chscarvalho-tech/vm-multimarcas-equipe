/* Todas as composições do projeto.
   - Demo: demonstração curta (src/videos/demo) e modelo de vídeo novo em 16:9
   - Modelo-Vertical: modelo de vídeo novo em 9:16 (src/videos/modelo-vertical), da Edição de Vídeo
   - Modelo-Tour-Carro: vídeo gravado no celular + legenda + cartão do carro + fechamento (VM Multimarcas)
   - filme: o filme modelo inteiro (Filme-16x9) e as 19 cenas isoladas (M-01 ... M-19)
   - transicoes: cada uma das 20 transições isolada (T-chicoteLuz, T-glitchRGB, ...)
   Vídeo novo: crie a pasta em src/videos/<nome>/ (copie a demo ou o modelo-vertical) e registre a composição aqui. */
import React from 'react';
import { ComposicoesFilme } from './filme/Filme';
import { ComposicoesTransicoes } from './transicoes/catalogo';
import { ComposicaoDemo } from './videos/demo/Demo';
import { ComposicaoModeloVertical } from './videos/modelo-vertical/ModeloVertical';
import { ComposicaoTourCarro } from './videos/modelo-tour-carro/TourCarro';

export const RemotionRoot: React.FC = () => (
  <>
    <ComposicaoDemo />
    <ComposicaoModeloVertical />
    <ComposicaoTourCarro />
    <ComposicoesFilme />
    <ComposicoesTransicoes />
  </>
);
