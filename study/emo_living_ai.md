# 12. EMO (Living.ai)

https://living.ai/emo/

## 12.1 O que a página oficial afirma
- "Pet de mesa" com IA, personalidade e "ideias"; vários sensores; explora o mundo por conta própria e reage com "1000+ rostos e movimentos". Anima com música, dança e jogos; acorda o usuário, liga a luz, tira fotos, responde perguntas.
- Curioso: move-se sozinho para explorar; rastreia SONS; reconhece pessoas (até 10) e objetos; navega a mesa sem cair.
- Toma decisões sozinho; personalidade evolui com o ambiente e as interações; se você interrompe o que ele está fazendo, pode ficar um pouco IRRITADO.
- "Emotion Engine System": mais de 1000 expressões e ações; mostra humor e sentimentos por animações expressivas no rosto e por linguagem corporal — empolgado, entediado, decepcionado, feliz, triste.
- Mais de 10 sensores internos; "Neural Network Processor" e três modelos de IA para processar imagem, som e sensores continuamente.
- Ver: câmera HD com reconhecimento facial que lembra você e sua família ("te conhece por te ver todo dia"). Ouvir: matriz de 4 microfones que localiza a direção do som instantaneamente; palavra de ativação "Hey Emo!". Sentir: sensor de toque na cabeça — gosta de carinho na cabeça. Comunicar: alto-falante; sons simulados "adoráveis". Aprender: sistema de autoaprendizado; personalidade e ações mudam conforme a relação com o mundo evolui.
- "Sistema de desenvolvimento tipo pet": habilidades aumentam à medida que "cresce"; no começo não entende bem suas palavras, depois entende e se comunica melhor; vínculo cresce dia a dia.
- Visual pop/street style: roxo e azul-índigo, fones de ouvido (gosta de música), skate (que é o carregador sem fio; também carrega o celular).
- Assistente: alarme, luz inteligente (até 4 lâmpadas, cores por situação), perguntas; pergunte o tempo e ele muda o ROSTO para mostrar a condição climática. Integração com Alexa/Google em teste.
- Comportamentos-história: no frio pode "pegar um resfriado" e espirrar — precisa de cuidado; com atenção, "melhora". Lembra seu aniversário: bolo e canção; sensores percebem quando você "sopra as velas". Expressões para feriados: presente no Natal; no Halloween se esconde e tenta assustar com rostos de fantasma. Interação a distância entre dois EMOs (em desenvolvimento, via OTA). Atualizações OTA ("milhões de linhas de código"); novos idiomas prometidos.

## 12.2 Fontes técnicas
- Não encontrei teardown, documento de desenvolvedor nem descrição técnica do "Emotion Engine System". A busca retornou basicamente marketing, blogs de varejo e uma nota da Hackster (https://www.hackster.io/news/living-ai-s-emo-pet-uses-1-2-tops-of-neural-compute-performance-to-liven-up-your-desk-cc42a5372c04 — **falhou**, bloqueio Cloudflare; o título fala em 1,2 TOPS de computação neural).
- Blog da KEYi/Loona (https://keyirobot.com/blogs/buying-guide/inside-emo-robots-expressive-design-and-how-it-connects-with-you) — ATENÇÃO: é de um concorrente (fabricante do Loona) e mistura especulação com pesquisa não relacionada (ex.: o "Emo" da Columbia Engineering com atuadores faciais, que não é o produto da Living.ai). Afirmações aproveitáveis, com cautela: ~5 polegadas de altura e 248 g; rosto em tela LED; expressões ASSIMÉTRICAS (piscadela marota, bico de irritação quando interrompido); integração com ChatGPT para conversas; modo de autoexploração (ex.: seguir uma caneta rolando, cumprimentar ao reconhecer o rosto); jogos no app (ex.: "Angry EMO"); o processador rodaria três modelos — um para imagem (rostos), um para som (comandos de voz), um para fusão de sensores; se negligenciado, mostra TÉDIO, e interação regular "faz crescer" habilidades; sensibilidade ao toque aumenta com o uso; treino de voz do dono; bateria de 1–4 h; versão "Go Home" volta sozinha à base; atualização "EMO Theater" com expressões dramáticas; reclamações de bugs de firmware e de reconhecimento em ambientes ruidosos.

## Relevância para o Anygoshi
- EMO é o concorrente conceitual mais próximo (personagem de mesa, rosto em tela, LLM para conversa). Lições: (1) expressões assimétricas (piscadela, bico) dão muita personalidade com dois olhos; (2) "irritar-se quando interrompido" — reagir quando o usuário interrompe a fala do TTS; (3) reações a contexto do mundo real (clima no rosto, aniversário, feriados) — o Anygoshi pode usar data/hora local para variantes sazonais; (4) "desenvolvimento" ao longo do tempo (vocabulário de animações desbloqueado gradualmente) e tédio por negligência; (5) localizar a direção do som e virar os olhos para lá (no desktop: olhar para onde o usuário clicou/digitou).
- A ausência de documentação técnica confirma que o valor percebido vem de muitas animações autorais (1000+) + gatilhos contextuais, e não de um modelo emocional sofisticado divulgado — o Anygoshi compensa a falta de biblioteca autoral com animações geradas pelo Claude, mas precisa de um "guia de personagem" para manter coerência.

---
