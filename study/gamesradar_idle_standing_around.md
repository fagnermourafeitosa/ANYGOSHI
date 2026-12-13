# 2. GamesRadar / Edge — "The deceptively complex art of just standing around"

https://www.gamesradar.com/deceptively-complex-art-doing-nothing-standing-around

(Artigo republicado da revista Edge. O texto baixado veio com muito ruído de newsletter/menus; abaixo, só o conteúdo do artigo.)

## 2.1 Tese
- Ficar parado "sem fazer nada" dá muito trabalho e envolve responsabilidade. As pessoas fixam-se nos elementos chamativos (captura facial, artes marciais, táticas militares, bicicletas, enterradas), mas são os detalhes pequenos que se destacam. A animação idle é o herói anônimo da performance em games.
- Exemplos de idles memoráveis citados: Sam Gideon fumando um cigarro rápido em Vanquish; um guarda resfriado em Metal Gear Solid; um policial sendo importunado por uma mosca em Deus Ex: Human Revolution; Sonic, Mario e ToeJam & Earl (idles clássicos de impaciência); o desfile de pedestres de Skyrim.

## 2.2 Jon Maine (diretor de animação, Avalanche Studios)
- Função estrutural do idle: é a posição comum de onde todos os outros movimentos partem e para onde voltam.
- Função de crença: o idle "casa" o personagem com o ambiente e convence o jogador de que ele existe no mundo — por isso vale investir tempo.
- Inimigo nº 1: REPETIÇÃO, sobretudo nos idles "core" que fazem loop quando nada acontece. Exemplo: se o personagem coça o nariz dentro do idle padrão, isso se repetirá sem parar e quebrará a credibilidade.
- Regra: guardar gestos marcantes (coçar o nariz, olhar em volta, checar a arma) para VARIANTES de idle tocadas esporadicamente; o idle base deve ser discreto.
- Evita os idles de "respiração pesada" típicos de jogos exagerados/cartunescos. Há um equilíbrio fino entre demais e de menos, e é preciso considerar o TAMANHO e a RESOLUÇÃO do personagem na tela: pouco movimento → parece congelado como estátua, especialmente com a câmera longe; movimento exagerado → parece forçado e artificial.
- Direção de atores: explicar a situação ao ator e onde o movimento será usado. Muitas vezes ajuda "construir" o estado antes de capturar: para parecer sem fôlego, pedir corridas e sprints antes; para parecer energizado, pedir uma sequência de socos e chutes antes de gravar o idle.
- Abordagem moderna: em vez de um único loop, uma série de movimentos que afetam dinamicamente uma única pose, usando CAMADAS ADITIVAS com BLENDING — mais variedade com menos memória. Exemplo: combinar uma animação relaxada sutil com uma versão ofegante e misturar as duas conforme o tempo que o personagem passou correndo.

## 2.3 Mick Morris (diretor-geral da Audiomotion, estúdio de mocap)
- Lista de captura típica de um jogo contém muitos itens de idle: "arma", "checar arma", "idle checar, olhar em volta", "arrastar os pés", "respirações pesadas", "decepção", "olhares nervosos", "reações menores", "olhar para fora da câmera". Mesmo sem capturar rosto, tenta-se capturar a essência emocional com o corpo; o diretor de animação lista tudo isso porque é tão importante quanto a ação.
- Idles não são baratos nem simples. Exemplo: quatro Navy SEALs passaram duas semanas em captura; para movimentos militares (limpar sala, buscar cobertura) eram ótimos, mas para nuances sutis e pequenos gestos tinham dificuldade — um ator tradicional transmite isso muito melhor e sem repetições infinitas.
- Anedota (masterclass de Michael Caine, contada sobre Jack Lemmon): o diretor pede "menos" repetidamente; Lemmon diz que, se fizer menos, não estará fazendo nada; o diretor responde que agora ele entendeu. Moral: os personagens parados não estão "sem fazer nada" — estão fazendo algo que apenas parece sem importância. Silêncios e momentos "vazios" são ofício de direção.

## Relevância para o Anygoshi
- O idle do Anygoshi (respiração, piscar, deriva do olhar) é a "posição base" de onde toda animação do Claude parte e para onde deve voltar — os scripts do Claude devem sempre terminar retornando suavemente ao estado de repouso (blend de saída), nunca cortar.
- Anti-repetição: nada distintivo dentro do loop base. Respiração e piscar devem ter jitter de período/amplitude; gestos característicos (olhar para o cursor, "espreguiçar", balançar) devem ser variantes raras, com cooldown, sorteadas.
- Escala/resolução: o Anygoshi é pequeno na tela; movimento de idle tem de ser perceptível nesse tamanho (se a esfera for minúscula, amplitude relativa maior), mas sem "respiração pesada" cartunesca constante.
- Camadas aditivas + blend por estado: em vez de trocar de idle, misturar um idle "calmo" e um "agitado" (ou "cansado") por um peso contínuo (ex.: tempo desde a última interação, energia da conversa). Combina com o modelo de camadas do Nutty.
- "Construir o estado": antes de um idle "ofegante/animado" ou após uma resposta longa/emocional, deixar um resíduo (respiração mais rápida que decai), como o ator que corre antes de gravar.

---
