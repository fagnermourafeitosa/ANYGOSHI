export const portraitFiles = {
  neutro: 'retrato-teste.png',
  'boca-a': 'expressions/boca-a.png',
  'boca-o': 'expressions/boca-o.png',
  alegria: 'expressions/alegria.png',
  curiosidade: 'expressions/curiosidade.png',
  surpresa: 'expressions/surpresa.png',
  'olhos-fechados': 'expressions/olhos-fechados.png',
  desconfianca: 'expressions/desconfianca.png',
  concentracao: 'expressions/concentracao.png',
} as const;

export type PortraitFrameId = keyof typeof portraitFiles;
