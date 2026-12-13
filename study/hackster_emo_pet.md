# Hackster — "Living.Ai's Emo 'Pet' Uses 1.2 TOPS of Neural Compute Performance to Liven Up Your Desk" (Gareth Halfacree, ~2020)

https://www.hackster.io/news/living-ai-s-emo-pet-uses-1-2-tops-of-neural-compute-performance-to-liven-up-your-desk-cc42a5372c04

Colado pelo usuário porque o site bloqueou o acesso automático (Cloudflare). Notas em paráfrase.

## Proposta

- Um "pet de mesa" com IA embarcada que exibe personalidade.
- Segundo Hongtao Zhang (Living.Ai), o Emo explora o mundo sozinho e reage ao dono com mais de 1000 rostos e movimentos.
- Funções de companhia: anima o dono com música, dança e jogos online.
- Funções de utilidade: desperta o dono, acende a luz, tira fotos e responde perguntas.

## Comportamento e personalidade (descrição do fabricante)

- **Curioso:** se move de forma independente para explorar o entorno por conta própria.
- **Sentidos:** rastreia sons, reconhece até 10 pessoas e objetos, e navega pela mesa sem cair.
- **Decide sozinho.** **A personalidade evolui conforme o ambiente e as interações com o dono.**
- **Se o dono interrompe o que ele está fazendo, ele pode ficar um pouco irritado.** Ou seja, ele tem uma atividade própria em andamento, e a interrupção é um evento emocional.

## Hardware

- SoC não especificado, com coprocessador neural de até 1,2 TOPS.
- Quatro microfones de campo distante e câmera frontal grande-angular.
- Sensor de distância a laser ToF (até 25 cm) e quatro sensores ópticos de queda sob os pés.
- Giroscópio e acelerômetro de 6 eixos, sensor de toque e sensor de luz.
- Tela frontal que forma o rosto.

## Acessórios e integrações

- O "skate" que acompanha serve de base de carregamento sem fio para o smartphone.
- Uma lâmpada inteligente, ligada na tomada, integra com o despertador do robô.
- Funciona como assistente de voz, com integração com Alexa e Google Assistant em teste.
- Foi para financiamento coletivo no Kickstarter, a US$ 129 para os primeiros apoiadores: https://www.kickstarter.com/projects/livingai/emo-the-coolest-ai-desktop-pet-with-personality-and-ideas

## Relevância para o Anygoshi

- **Ter uma atividade própria quando ninguém fala:** explorar, rastrear sons. O Anygoshi hoje só tem reflexos no idle e não "faz" nada por iniciativa própria.
- **A interrupção como evento emocional:** quando a pessoa fala enquanto ele está ocupado, ele pode demonstrar uma leve irritação antes de atender. Isso exige que ele esteja ocupado com alguma coisa e que haja estado de humor.
- **Personalidade que evolui com as interações:** é estado de longo prazo, não por resposta. Ver `sentipolis.md`, `anki_cozmo_vector.md` e `designnews_cozmo_to_vector.md`.
- **Rastrear sons:** o Anygoshi já reage à voz da pessoa com os pulsos de entrada. Ele poderia também virar o olhar na direção de onde o som veio, se houver captação estéreo, ou ao menos reagir a sons altos.
- **Reconhecimento de pessoas:** o Anygoshi já tem câmera. Reconhecer quem está falando permitiria reagir diferente a cada pessoa.
